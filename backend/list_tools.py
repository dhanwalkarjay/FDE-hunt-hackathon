import asyncio
import json
import os

from dotenv import load_dotenv
from mcp import ClientSession
from mcp.client.streamable_http import streamablehttp_client

load_dotenv()


async def main():
    async with streamablehttp_client(os.environ["ALUMNX_MCP_URL"]) as (read, write, _):
        async with ClientSession(read, write) as session:
            await session.initialize()
            for tool in (await session.list_tools()).tools:
                if tool.name.startswith("search_jobs"):
                    print(tool.name)
                    print(tool.description)
                    print(json.dumps(tool.inputSchema, indent=2))


asyncio.run(main())