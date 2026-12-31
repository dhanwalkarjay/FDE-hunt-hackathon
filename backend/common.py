import os
from dotenv import load_dotenv
from google import genai
from google.genai import types
from supabase import create_client

load_dotenv()

MODEL = "gemini-3.1-flash-lite"
ai = genai.Client(
    api_key=os.environ["GEMINI_FDE_TALENT_HUNT_KEY"],
    http_options={"base_url": "https://fde-talent-hunt-geminikeys.onrender.com"},
)
db = create_client(os.environ["SUPABASE_URL"], os.environ["SUPABASE_SERVICE_KEY"])


def embed(text):
    result = ai.models.embed_content(
        model="gemini-embedding-2",
        contents=text,
        config=types.EmbedContentConfig(output_dimensionality=768),
    )
    return result.embeddings[0].values
