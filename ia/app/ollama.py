"""Client minimal pour l'API REST d'Ollama (https://github.com/ollama/ollama/blob/main/docs/api.md)."""

import json
import base64
from typing import Any

import httpx

from .config import settings


class OllamaIndisponible(Exception):
    pass


async def discuter(
    messages: list[dict[str, str]],
    *,
    format_json: dict[str, Any] | None = None,
    temperature: float = 0.3,
) -> str:
    """Envoie une conversation au modèle et renvoie le texte de sa réponse.

    `format_json` : schéma JSON imposé à la réponse (sorties structurées d'Ollama).
    """
    corps: dict[str, Any] = {
        "model": settings.ollama_modele,
        "messages": messages,
        "stream": False,
        "options": {"temperature": temperature},
    }
    if format_json is not None:
        corps["format"] = format_json
    try:
        async with httpx.AsyncClient(timeout=settings.ollama_timeout_s) as client:
            res = await client.post(f"{settings.ollama_url}/api/chat", json=corps)
            res.raise_for_status()
            contenu = res.json()
            message = contenu.get("message") if isinstance(contenu, dict) else None
            texte = message.get("content") if isinstance(message, dict) else None
            if not isinstance(texte, str) or not texte.strip():
                raise OllamaIndisponible("Ollama a renvoyé une réponse vide ou invalide")
            return texte
    except OllamaIndisponible:
        raise
    except (httpx.HTTPError, KeyError, ValueError, json.JSONDecodeError) as e:
        raise OllamaIndisponible(str(e)) from e


async def discuter_json(messages: list[dict[str, str]], schema: dict[str, Any], **kwargs: Any) -> dict[str, Any]:
    texte = await discuter(messages, format_json=schema, **kwargs)
    try:
        return json.loads(texte)
    except json.JSONDecodeError as e:
        raise OllamaIndisponible(f"Réponse non JSON : {texte[:100]}") from e


async def est_disponible() -> bool:
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            res = await client.get(f"{settings.ollama_url}/api/tags")
            modeles = [m["name"].split(":")[0] for m in res.json().get("models", [])]
            return settings.ollama_modele.split(":")[0] in modeles
    except Exception:
        return False


async def est_disponible_modele(modele: str) -> bool:
    try:
        async with httpx.AsyncClient(timeout=3) as client:
            res = await client.get(f"{settings.ollama_url}/api/tags")
            res.raise_for_status()
            modeles = [m["name"] for m in res.json().get("models", [])]
            nom = modele.split(":")[0]
            return any(m.split(":")[0] == nom for m in modeles)
    except Exception:
        return False


async def analyser_image(image: bytes, mime_type: str = "image/jpeg") -> dict[str, Any]:
    """Photo d'inondation : y a-t-il de l'eau, à quel niveau ?"""
    consigne = (
        "Analyse cette photo pour FlowManage, application d'inondation en Côte d'Ivoire. "
        "Ne suppose pas qu'une route mouillée signifie une inondation. "
        "Réponds uniquement en JSON avec: "
        '\"inondee\" (boolean), \"niveau\" (FAIBLE, MODERE ou ELEVE), '
        '\"confiance\" (0 à 1), \"resume\" (moins de 20 mots), '
        '\"personnesEnDanger\" (boolean).'
    )
    schema = {
        "type": "object",
        "properties": {
            "inondee": {"type": "boolean"},
            "niveau": {"type": "string", "enum": ["FAIBLE", "MODERE", "ELEVE"]},
            "confiance": {"type": "number", "minimum": 0, "maximum": 1},
            "resume": {"type": "string", "maxLength": 200},
            "personnesEnDanger": {"type": "boolean"},
        },
        "required": ["inondee", "niveau", "confiance", "resume", "personnesEnDanger"],
    }
    return await regarder(image, consigne, schema)


async def regarder(image: bytes, consigne: str, schema: dict[str, Any]) -> dict[str, Any]:
    """Pose une question au modèle de vision sur une image ; réponse conforme au schéma JSON."""
    corps = {
        "model": settings.ollama_vision_modele,
        "messages": [{
            "role": "user",
            "content": consigne,
            "images": [base64.b64encode(image).decode("ascii")],
        }],
        "stream": False,
        "format": schema,
        "options": {"temperature": 0.1},
    }
    try:
        async with httpx.AsyncClient(timeout=settings.ollama_timeout_s) as client:
            res = await client.post(f"{settings.ollama_url}/api/chat", json=corps)
            res.raise_for_status()
            texte = res.json()["message"]["content"]
            if not isinstance(texte, str) or not texte.strip():
                raise OllamaIndisponible("Le modèle de vision a renvoyé une réponse vide")
            return json.loads(texte)
    except (httpx.HTTPError, KeyError, ValueError, json.JSONDecodeError) as e:
        raise OllamaIndisponible(str(e)) from e
