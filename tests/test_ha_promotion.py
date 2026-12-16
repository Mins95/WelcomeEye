"""Verify when the expensive HA runtime jobs must run again."""
import json
from pathlib import Path
import unittest
from unittest.mock import patch

import yaml

from tools import check_ha_promotion as plan


class PromotionTests(unittest.TestCase):
    def setUp(self):
        beta = '0.5.0-beta.3'
        manifest = json.dumps({
            'version': beta,
            'requirements': [
                f'aiortc@https://github.com/Mins95/WelcomeEye/releases/download/v{beta}/a.whl#sha256=abc',
                'other==1',
            ],
        })
        constants = f"VERSION = '{beta}'\nCONFIG = True\n"
        self.blobs = {
            'parent:' + plan.MANIFEST: manifest,
            'parent:' + plan.CONSTANTS: constants,
            'HEAD:' + plan.MANIFEST: manifest.replace(beta, '0.5.0'),
            'HEAD:' + plan.CONSTANTS: constants.replace(beta, '0.5.0'),
        }

    def check(self, extra='docs/release.md', mode=''):
        def git(command, *args):
            if command == 'show':
                return self.blobs[args[0]]
            if '--summary' in args:
                return mode
            return '\0'.join([plan.MANIFEST, plan.CONSTANTS, 'tools/build_release.py', extra, ''])

        with patch.object(plan, 'git', git):
            return plan.promotion('parent')

    def test_only_exact_promotion(self):
        self.assertEqual(self.check(), 'v0.5.0-beta.3')
        self.assertIsNone(self.check(mode='mode change'))
        for path in (plan.PACKAGE + 'camera.py', 'tools/verify_r002_runtime.py',
                     'tools/crc32c/build_aiortc.py', '.github/workflows/validate.yml',
                     'tools/check_ha_promotion.py', 'requirements.txt'):
            with self.subTest(path=path):
                self.assertIsNone(self.check(path))

    def test_reject_modified_constants_or_requirements(self):
        for path, before, after in (
            (plan.CONSTANTS, 'True', 'False'), (plan.MANIFEST, '0.5.0', '0.5.1'),
            (plan.MANIFEST, '0.5.0', '0.5.0-beta.4'), (plan.MANIFEST, 'abc', 'def'),
            (plan.MANIFEST, 'other==1', 'other==2'), (plan.MANIFEST, 'a.whl', 'b.whl'),
        ):
            key = 'HEAD:' + path
            with self.subTest(before=before, after=after), patch.dict(
                self.blobs, {key: self.blobs[key].replace(before, after)}
            ):
                self.assertIsNone(self.check())

    def test_require_every_successful_job_on_published_main_beta(self):
        run = dict(head_sha='parent', head_branch='main', event='push', id=3,
                   head_repository={'full_name': 'owner/repo'}, conclusion='success', html_url='run')
        ref = dict(type='commit', sha='parent')
        release = dict(draft=False, prerelease=True, tag_name='v0.5.0-beta.3')
        jobs = [dict(name=name, conclusion='success') for name in sorted(plan.HA_JOBS)]

        def evidence():
            replies = map(json.dumps, [{'object': ref}, release, {'workflow_runs': [run]}, {'jobs': jobs}])
            with patch.object(plan.subprocess, 'check_output', side_effect=replies):
                return plan.evidence('owner/repo', 'parent', 'v0.5.0-beta.3')

        self.assertEqual(evidence(), 'run')
        for target, change in (
            (run, dict(head_sha='other')), (run, dict(event='pull_request')),
            (run, dict(conclusion='failure')), (run, dict(head_branch='preview')),
            (run, dict(head_repository={'full_name': 'fork/repo'})), (ref, dict(sha='other')),
            (release, dict(draft=True)), (release, dict(prerelease=False)),
            (jobs[0], dict(conclusion='skipped')), (jobs[1], dict(conclusion='failure')),
        ):
            with self.subTest(change=change), patch.dict(target, change):
                self.assertIsNone(evidence())
        jobs.pop()
        self.assertIsNone(evidence())

    def test_matrix_matches_evidence_and_only_runtime_can_skip(self):
        workflow = Path(__file__).resolve().parents[1] / '.github/workflows/validate.yml'
        jobs = yaml.safe_load(workflow.read_text(encoding='utf-8'))['jobs']
        runtime = jobs['r002-runtime']
        self.assertEqual(plan.HA_JOBS, {f'r002-runtime ({v})' for v in runtime['strategy']['matrix']['ha']})
        self.assertEqual(runtime['needs'], 'ha-plan')
        self.assertIn("!cancelled() && needs.ha-plan.outputs.reuse != 'true'", runtime['if'])
        self.assertEqual(jobs['ha-plan']['if'], "github.event_name == 'push' && github.ref == 'refs/heads/main'")
        self.assertEqual([name for name, job in jobs.items() if 'ha-plan' in str(job.get('needs'))],
                         ['r002-runtime'])
