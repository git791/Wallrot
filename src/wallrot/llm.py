"""Direct Nebius Token Factory calls (no router), with schema validation."""
import base64
import json
import os
from typing import TypeVar

from openai import OpenAI
from pydantic import BaseModel, ValidationError

from .config import TOKEN_FACTORY_URL

T = TypeVar("T", bound=BaseModel)


class TokenFactory:
    def __init__(self, client: OpenAI | None = None):
        self.client = client or OpenAI(
            base_url=TOKEN_FACTORY_URL,
            api_key=os.environ["NEBIUS_API_KEY"],
            timeout=90,
            max_retries=3,
        )
        self.usage: list[dict] = []

    def structured(self, model: str, system: str, user: str, schema: type[T],
                   images: list[bytes] | None = None) -> T:
        content: list[dict] = [{"type": "text", "text": user}]
        for img in images or []:
            url = "data:image/jpeg;base64," + base64.b64encode(img).decode()
            content.append({"type": "image_url", "image_url": {"url": url}})
        spec = schema.model_json_schema()
        system = f"{system}\n\nReply with JSON matching this schema:\n{json.dumps(spec)}"
        messages = [{"role": "system", "content": system},
                    {"role": "user", "content": content}]
        error = None
        for _ in range(2):  # one repair attempt
            res = self.client.chat.completions.create(
                model=model,
                messages=messages,
                temperature=0,
                response_format={
                    "type": "json_schema",
                    "json_schema": {"name": schema.__name__, "schema": spec},
                },
            )
            if res.usage:
                self.usage.append({"model": model, "in": res.usage.prompt_tokens,
                                   "out": res.usage.completion_tokens})
            raw = res.choices[0].message.content or ""
            try:
                return schema.model_validate_json(raw)
            except ValidationError as exc:
                error = exc
                messages += [{"role": "assistant", "content": raw},
                             {"role": "user", "content": f"Invalid JSON: {exc}. Send it again."}]
        raise RuntimeError(f"{model} returned invalid JSON twice: {error}")
