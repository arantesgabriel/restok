import ast
import unittest
from pathlib import Path
from types import SimpleNamespace
source = Path(__file__).parent / 'staged' / 'tls-policy-prototype.py'
tree = ast.parse(source.read_text(encoding='utf-8'))
policy = {}
definition = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == 'restok_allowed')
exec(compile(ast.Module(body=[definition], type_ignores=[]), str(source), 'exec'), policy)

class RestokPolicyTest(unittest.TestCase):
    def allowed(self, method, path, backend=True, stage='read-only', headers=None):
        return policy['restok_allowed'](SimpleNamespace(method=method, path=path, headers=headers or {}), backend, stage)

    def test_bootstrap_only_auth(self):
        path = '/auth/v1/token?grant_type=password'
        self.assertTrue(self.allowed('POST', path, stage='bootstrap'))
        self.assertFalse(self.allowed('POST', path))
        self.assertFalse(self.allowed('POST', '/auth/v1/token?grant_type=refresh_token', stage='bootstrap'))

    def test_reads_and_mutations(self):
        self.assertTrue(self.allowed('GET', '/rest/v1/products?select=name'))
        self.assertTrue(self.allowed('POST', '/rest/v1/rpc/get_household_members'))
        self.assertTrue(self.allowed('POST', '/rest/v1/rpc/get_household_invites'))
        for path in ('/rest/v1/profiles', '/rest/v1/categories', '/rest/v1/rpc/create_household_invite', '/rest/v1/rpc/revoke_household_invite'):
            for stage in ('bootstrap', 'read-only'):
                for method in ('POST', 'PATCH', 'PUT', 'DELETE'):
                    self.assertFalse(self.allowed(method, path, stage=stage))
        self.assertFalse(self.allowed('GET', '/rest/v1/products', headers={'sec-fetch-mode': 'navigate'}))
        self.assertFalse(self.allowed('GET', '/auth/v1/admin/users'))
        self.assertFalse(self.allowed('GET', '/realtime/v1/websocket', headers={'upgrade': 'websocket'}))
        self.assertFalse(self.allowed('POST', '/app', backend=False))
        self.assertFalse(self.allowed('GET', '/app', backend=False, stage='unknown'))

if __name__ == '__main__':
    unittest.main()

