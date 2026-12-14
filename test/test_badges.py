"""README badge documents stay in sync with the survey catalog and layer registry."""
import importlib.util
import unittest
from pathlib import Path

spec = importlib.util.spec_from_file_location("build_badges", Path(__file__).parents[1] / "scripts/build_badges.py")
badges = importlib.util.module_from_spec(spec)
spec.loader.exec_module(badges)


class BadgeDocumentTests(unittest.TestCase):
    def test_committed_documents_match_registries(self):
        documents = badges.badge_documents()
        self.assertEqual(sorted(documents), ["layers.json", "surveys.json"])
        for name, document in documents.items():
            with self.subTest(name=name):
                target = badges.OUTPUT_DIR / name
                self.assertTrue(target.exists(), f"{target} is missing; run npm run badges:build")
                self.assertEqual(target.read_text(encoding="utf-8"), badges.render(document))

    def test_endpoint_documents_use_the_shields_schema(self):
        for name, document in badges.badge_documents().items():
            with self.subTest(name=name):
                self.assertEqual(document["schemaVersion"], 1)
                self.assertTrue(document["label"])
                self.assertTrue(str(document["message"]).isdigit())


if __name__ == "__main__":
    unittest.main()
