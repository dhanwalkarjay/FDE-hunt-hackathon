import os
from dotenv import load_dotenv
from google import genai

load_dotenv()
client = genai.Client(
    api_key=os.environ["GEMINI_FDE_TALENT_HUNT_KEY"],
    http_options={"base_url": "https://fde-talent-hunt-geminikeys.onrender.com"},
)
r = client.models.generate_content(model="gemini-3.1-flash-lite", contents="Say hello")
print(r.text)
print(r.usage_metadata)