"""Read only public Supabase auth settings. Do not send email or print credentials."""
import json, pathlib, urllib.request
config=json.loads((pathlib.Path(__file__).resolve().parent.parent/"Shanuuu/Web/auth-config.json").read_text())
try:
    req=urllib.request.Request(config["url"]+"/auth/v1/settings",headers={"apikey":config["publishableKey"],"Accept":"application/json"})
    with urllib.request.urlopen(req,timeout=12) as r: data=json.load(r)
    print("Live provider flags (not delivery confirmation):",json.dumps({"email":data.get("external",{}).get("email"),"google":data.get("external",{}).get("google"),"github":data.get("external",{}).get("github"),"disable_signup":data.get("disable_signup"),"mailer_autoconfirm":data.get("mailer_autoconfirm")}))
except Exception as e: print("Could not query auth configuration:",type(e).__name__)
