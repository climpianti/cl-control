"""Responsive home sections, including empty favorites and multiple floors."""
import unittest
from custom_components.cl_control.dashboard_native import build_dashboard_model, build_native_lovelace

class ResponsiveHomeTests(unittest.TestCase):
    def test_home_groups_span_available_width(self):
        areas = [{"id": f"room{i}", "name": f"Room {i}", "floor_id": f"floor{i//4}",
                  "floor_name": f"Floor {i//4}"} for i in range(12)]
        entities = [{"entity_id": f"light.room{i}", "domain": "light",
                     "area_id": f"room{i}"} for i in range(12)]
        for level in ("essential", "standard", "pro"):
            with self.subTest(level=level):
                model = build_dashboard_model(registry_entities=entities, areas=areas,
                    runtime={"experience_level": level}, site={}, branding={}, version="test", revision=1)
                home = build_native_lovelace(model)["views"][0]
                self.assertEqual(home["max_columns"], 3)
                for section in home["sections"]:
                    self.assertEqual(section.get("column_span"), 3)
                cards = [c.get("card", c) for sec in home["sections"] for c in sec["cards"]]
                self.assertEqual(sum(c.get("type") == "custom:cl-control-home-favorites-card" for c in cards), 1)
                room_cards = [c for c in cards if c.get("type") in ("area", "custom:cl-control-area-pro-card")]
                self.assertEqual(len(room_cards), 12)
                self.assertTrue(all(c["grid_options"]["columns"] == 6 for c in room_cards))
                headings = [c for c in cards if c.get("type") == "heading"]
                self.assertTrue(headings)
                self.assertTrue(all(c["grid_options"]["columns"] == "full" for c in headings))
                model["home_section_order"] = ["areas", "systems", "cl_systems"]
                ordered = build_native_lovelace(model)["views"][0]["sections"]
                groups = [sec["cards"][0].get("heading") for sec in ordered if sec["cards"]]
                self.assertLess(groups.index("Floor 0"), groups.index("Sistemi"))

if __name__ == "__main__":
    unittest.main()
