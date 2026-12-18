"""Searchable areas and systems preserve card types and restricted scope."""
import unittest
from custom_components.cl_control.dashboard_native import build_dashboard_model, build_native_lovelace
from custom_components.cl_control.user_access import restricted_dashboard

def search(view):
    return next(card for section in view["sections"] for card in section["cards"]
                if card["type"]=="custom:cl-control-entity-search-card")

def entries(card):
    return [item.get("card",item) for group in card["groups"] for item in group["entities"]]

class UniversalSearchTests(unittest.TestCase):
    def fixture(self):
        rows=[("light.room","a","LED soggiorno"),("switch.room","a","Interruttore"),
              ("switch.socket","a","Presa"),("camera.room","a","Camera"),
              ("light.other","b","Luce privata"),("input_button.allowed","a","Comando"),
              ("input_button.denied","a","Comando escluso"),("switch.other","b","Relè privato")]
        records=[{"entity_id":eid,"domain":eid.split(".")[0],"area_id":area,"name":name,
                  **({"device_class":"outlet"} if eid=="switch.socket" else {})}
                 for eid,area,name in rows]
        model=build_dashboard_model(registry_entities=records,
            areas=[{"id":"a","name":"Area A"},{"id":"b","name":"Area B"}],
            runtime={},site={},branding={},version="test",revision=1)
        return {"model":model,"config":build_native_lovelace(model)}

    def test_area_and_switch_outlet_camera_search(self):
        payload=self.fixture()
        views={v["path"]:v for v in payload["config"]["views"]}
        area=search(views["area-a"])
        self.assertEqual(area["module"],"area")
        self.assertEqual({e["entity"] for e in entries(area)},
                         {"light.room","switch.room","switch.socket","camera.room",
                          "input_button.allowed","input_button.denied"})
        for module,eid in (("lights","light.room"),("switches","switch.room"),
                           ("outlets","switch.socket"),("cameras","camera.room")):
            self.assertIn(eid,{e["entity"] for e in entries(search(views[module]))})

    def test_restricted_search_never_adds_entities(self):
        result=restricted_dashboard(self.fixture(),{"areas":["a"],
            "systems":["lights","switches","outlets"],"command_entities":["input_button.allowed"]})
        views={v["path"]:v for v in result["config"]["views"]}
        self.assertNotIn("area-b",views)
        self.assertNotIn("camera.room",str(result))
        self.assertNotIn("light.other",str(result))
        self.assertNotIn("switch.other",str(result))
        self.assertNotIn("input_button.denied",str(result))
        self.assertEqual({e["entity"] for e in entries(search(views["area-a"]))},
                         {"light.room","switch.room","switch.socket","input_button.allowed"})
        command=next(e for e in entries(search(views["commands"])) if e["entity"]=="input_button.allowed")
        self.assertTrue(command["use_user_manager_ws"])
        self.assertTrue(command["require_confirmation"])

if __name__=="__main__":
    unittest.main()
