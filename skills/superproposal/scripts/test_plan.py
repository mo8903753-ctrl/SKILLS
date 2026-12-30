import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

sys.path.insert(0,str(Path(__file__).resolve().parent))
from plan import plan, validate, cents


def scenarios(mode, **kw):
    return plan({"mode":mode,"aov":200,"product":"示例",**kw})["scenarios"]


class Models(unittest.TestCase):
    def test_defaults(self):
        for mode,amounts in [
            ("dtc",[150000,350000]), ("existing",[60000,120000]),
            ("ks",[120000,250000]),("igg",[120000,250000]),
            ("green",[85000,200000]),("makuake",[85000,200000])]:
            ss=scenarios(mode,baseline=[30000,40000,30000,40000,30000,30000],aov=197.37)
            self.assertEqual([s["marketing"] for s in ss],amounts)
            for s in ss:
                validate(s)
                self.assertTrue((s["orders"]-1)*s["aov"]<s["target"]<=s["orders"]*s["aov"])
                self.assertEqual(sum(cents(x["amount"]) for x in s["budget"]),100*s["marketing"])
                self.assertEqual(sum(x["orders"] for x in s["sources"]),s["orders"])

    def test_market(self):
        s=scenarios("dtc",channels={"Meta":{"lpv":.8}},market="A",
                    markets={"A":{"Meta":{"cpm":20,"ctr":.02,"cvr":.025}}})[0]
        f=s["funnel"][0]
        self.assertEqual((f["cpc"],f["visits"],f["forecast_orders"],f["assumed"]),(1,41688,1042,[]))
        self.assertEqual(f["required_budget"],50*f["orders"])
        self.assertEqual(s["months"][-1]["marketing"],42000)
        self.assertEqual(s["internal"]["order_gap"],s["orders"]-sum(x["forecast_orders"] for x in s["funnel"]))

    def test_source_mix(self):
        for mode,paid in (("dtc",[85,80]),("existing",[65,70])):
            for s,pct in zip(scenarios(mode,baseline=400000),paid):
                self.assertEqual(sum(x["orders"] for x in s["sources"][:3])*100,s["orders"]*pct)
                self.assertNotEqual(s["budget"][0]["amount"]/s["marketing"],s["sources"][0]["orders"]/s["orders"])
                self.assertEqual([x["orders"] for x in s["sources"]],[x["orders"] for x in s["funnel"]])
        s=scenarios("dtc",monthly_mix=[5,5,10,20,30,30],
                    source_mix=[50,50,0,0,0,0,0,0,0],
                    channels={"Meta":{"cpa":60},"Google":{"cpa":30}})[0]
        self.assertEqual([r["amount"] for r in s["budget"][:2]],[100000,50000])
        self.assertEqual(s["months"][0]["target"],25000)
        self.assertEqual(s["months"][-1]["marketing"],45000)
        self.assertEqual(s["funnel"][0]["required_budget"],75000)
        self.assertEqual(s["funnel"][0]["target_cpa"],80)
        self.assertEqual(scenarios("ks",purchase_10=.4)[0]["deposits"][1]["orders"],132)

    def test_reverse(self):
        s=scenarios("existing",targets=[250000],budgets=[50000],
                    channels={"KOL":{"capacity":1,"fee":100,"visits_per_unit":200,"cvr":.05}},
                    source_mix=[0,0,0,100,0,0,0,0,0])[0]
        f=s["funnel"][3]
        self.assertEqual((f["forecast_orders"],f["required_units"],f["required_budget"]),(10,125,12500))
        self.assertEqual(s["internal"]["gaps"][3]["orders"],1240)

    def test_west(self):
        for mode in ("ks","igg"):
            a,b=scenarios(mode)
            self.assertEqual([a["budget"][1]["amount"],b["budget"][1]["amount"]],[59560,152600])
            self.assertEqual([x["amount"] for x in a["prelaunch"]["destinations"]],[5280,10560,10560])
            self.assertEqual([x["orders"] for x in a["sources"]],[1350,900,300,300,90,60])
            self.assertEqual([x["orders"] for x in a["deposits"]],[198,99])
            self.assertEqual(a["internal"]["prelaunch_order_gap"],168)
            self.assertEqual(scenarios(mode,days=30,leads=13100)[0]["deposits"][1]["orders"],197)

    def test_japan(self):
        for mode in ("green","makuake"):
            for s in scenarios(mode):
                self.assertEqual([r["amount"] for r in s["budget"][-3:]],[206.25,1562.5,386.27])
                self.assertEqual([r["share"] for r in s["sources"]],[.45,.3,.1,.13,.02])
                self.assertNotIn("deposits",s)
                self.assertNotIn("pretest",s)
                self.assertEqual(s["launch"]["days"],60)

    def test_invalid(self):
        for mode,kw in [("ks",{"purchase_10":.5}),("igg",{"purchase_10":.29}),("dtc",{"monthly_mix":[1]*6}),("existing",{}),("dtc",{"aov":0}),("ks",{"targets":[15000]}),
                        ("igg",{"rates":[.21,.25],"budgets":[120000,250000]}),
                        ("green",{"days":30}),("makuake",{"conversion":.09}),
                        ("dtc",{"channels":{"Meta":{"cvr":1.1}}})]:
            with self.assertRaises(ValueError):
                scenarios(mode,**kw)
        s=scenarios("green")[0]
        s["launch"]["daily"][2]+=1
        with self.assertRaises(ValueError):
            validate(s)

    def test_cli(self):
        with tempfile.TemporaryDirectory() as tmp:
            for mode in ("dtc","existing","ks","igg","green","makuake"):
                data=dict(mode=mode,product="示例",aov=179.99,baseline=300000.50)
                src=Path(tmp)/"input.json"
                dst=Path(tmp)/"plan.json"
                src.write_text(json.dumps(data),encoding="utf8")
                subprocess.run([sys.executable,str(Path(__file__).with_name("plan.py")),str(src),"--out",str(dst)],check=True)
                self.assertEqual(json.loads(dst.read_text(encoding="utf8")),plan(data))


if __name__=="__main__":
    unittest.main()
