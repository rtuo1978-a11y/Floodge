"""Service IA de FlowManage — appelé uniquement par le back-end.

Lancer : uvicorn app.main:app --reload --port 8000
Documentation : http://localhost:8000/docs
"""

import io
import logging

from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, UploadFile
from PIL import Image, UnidentifiedImageError
from pydantic import ValidationError

from . import ollama, prompts, repli
from .config import settings
from .schemas import (
    AnalyseCause,
    AnalyseSignalement,
    Conseils,
    DemandeAnalyse,
    DemandeChat,
    DemandeConseils,
    DemandeTexteVocal,
    ReponseChat,
    TexteVocal,
    AnalysePhoto,
    TypeCause,
)

log = logging.getLogger("flowmanage.ia")

app = FastAPI(
    title="FlowManage IA",
    description="Analyse des signalements, conseils et textes d'alerte vocale (Ollama).",
    version="0.1.0",
)


def verifier_cle(x_api_key: str | None = Header(default=None)) -> None:
    if settings.environment == "production" and not settings.internal_api_key:
        raise HTTPException(status_code=503, detail="Clé interne IA non configurée")
    if settings.internal_api_key and x_api_key != settings.internal_api_key:
        raise HTTPException(status_code=401, detail="Clé interne invalide")


@app.get("/sante")
async def sante():
    return {
        "statut": "ok",
        "modele": settings.ollama_modele,
        "modeleVision": settings.ollama_vision_modele,
        "ollamaDisponible": await ollama.est_disponible_modele(settings.ollama_modele),
        "visionDisponible": await ollama.est_disponible_modele(settings.ollama_vision_modele),
    }


async def lire_photo(photo: UploadFile) -> bytes:
    """Vérifie la photo reçue et la réduit (1280 px) avant de la donner au modèle."""
    if photo.content_type not in {"image/jpeg", "image/png", "image/webp"}:
        raise HTTPException(status_code=415, detail="Format photo invalide: JPEG, PNG ou WebP attendu")

    contenu = await photo.read()
    if not contenu:
        raise HTTPException(status_code=400, detail="Photo vide")
    if len(contenu) > 8 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="Photo supérieure à 8 Mo")

    try:
        image = Image.open(io.BytesIO(contenu))
        image.verify()
        image = Image.open(io.BytesIO(contenu)).convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="Fichier photo illisible")

    image.thumbnail((1280, 1280))
    sortie = io.BytesIO()
    image.save(sortie, format="JPEG", quality=82)
    return sortie.getvalue()


@app.post("/analyse-photo", response_model=AnalysePhoto, dependencies=[Depends(verifier_cle)])
async def analyse_photo(photo: UploadFile = File(...)) -> AnalysePhoto:
    image_reduite = await lire_photo(photo)
    try:
        brut = await ollama.analyser_image(image_reduite, "image/jpeg")
        return AnalysePhoto.model_validate({**brut, "source": "ollama"})
    except (ollama.OllamaIndisponible, ValidationError) as e:
        log.warning("Analyse photo par repli: modèle de vision indisponible (%s)", e)
        return AnalysePhoto(
            inondee=False,
            niveau="FAIBLE",
            confiance=0.0,
            resume="Analyse automatique impossible; vérification humaine requise.",
            personnesEnDanger=False,
            source="regles",
        )


@app.post("/analyse-cause", response_model=AnalyseCause, dependencies=[Depends(verifier_cle)])
async def analyse_cause(
    photo: UploadFile = File(...),
    type: TypeCause = Form(...),
    description: str = Form(default="", max_length=1000),
) -> AnalyseCause:
    """Photo d'un point noir : montre-t-elle bien la cause annoncée ?"""
    image = await lire_photo(photo)
    schema = AnalyseCause.model_json_schema()
    schema["properties"].pop("source", None)
    consigne = prompts.CAUSE.format(type=type, description=description.strip() or "aucune")
    try:
        brut = await ollama.regarder(image, consigne, schema)
        return AnalyseCause.model_validate({**brut, "source": "ollama"})
    except (ollama.OllamaIndisponible, ValidationError) as e:
        log.warning("Point noir non analysé : modèle de vision indisponible (%s)", e)
        return AnalyseCause(
            causeVisible=False,
            typeEstime=type,
            prioriteSuggeree="MOYENNE",
            confiance=0.0,
            resume="Analyse automatique impossible; vérification humaine requise.",
            personneIdentifiable=False,
            source="regles",
        )


@app.post("/analyse-signalement", response_model=AnalyseSignalement, dependencies=[Depends(verifier_cle)])
async def analyse_signalement(d: DemandeAnalyse) -> AnalyseSignalement:
    consigne = prompts.ANALYSE.format(
        niveau=d.niveau, commune=prompts.ou_inconnu(d.commune), description=d.description
    )
    schema = AnalyseSignalement.model_json_schema()
    schema["properties"].pop("source", None)
    try:
        brut = await ollama.discuter_json([{"role": "user", "content": consigne}], schema, temperature=0.1)
        analyse = AnalyseSignalement.model_validate({**brut, "source": "ollama"})
        # Sécurité : si les règles détectent un besoin de secours, on ne laisse pas l'IA l'ignorer
        if repli.analyser(d.description, d.niveau).besoinSecours:
            analyse.besoinSecours = True
        return analyse
    except (ollama.OllamaIndisponible, ValidationError) as e:  # Ollama absent ou réponse hors schéma
        log.warning("Analyse par règles (Ollama indisponible : %s)", e)
        return repli.analyser(d.description, d.niveau)


@app.post("/texte-vocal", response_model=TexteVocal, dependencies=[Depends(verifier_cle)])
async def texte_vocal(d: DemandeTexteVocal) -> TexteVocal:
    consigne = prompts.TEXTE_VOCAL.format(
        niveau=d.niveau, commune=prompts.ou_inconnu(d.commune), titre=d.titre, message=d.message
    )
    try:
        texte = (await ollama.discuter([{"role": "user", "content": consigne}], temperature=0.2)).strip()
        if not texte or len(texte) > 400:
            raise ValueError("texte vide ou trop long")
        return TexteVocal(texte=texte)
    except (ollama.OllamaIndisponible, ValueError) as e:
        log.warning("Texte vocal par modèle (Ollama indisponible : %s)", e)
        return TexteVocal(texte=repli.texte_vocal(d.titre, d.message, d.niveau, d.commune), source="regles")


@app.post("/conseils", response_model=Conseils, dependencies=[Depends(verifier_cle)])
async def conseils(d: DemandeConseils) -> Conseils:
    consigne = prompts.CONSEILS.format(
        commune=prompts.ou_inconnu(d.commune),
        niveau_risque=prompts.ou_inconnu(d.niveauRisque),
        situation=d.situation,
    )
    schema = {
        "type": "object",
        "properties": {"conseils": {"type": "array", "items": {"type": "string"}, "minItems": 1, "maxItems": 6}},
        "required": ["conseils"],
    }
    try:
        brut = await ollama.discuter_json([{"role": "user", "content": consigne}], schema)
        liste = [c.strip() for c in brut.get("conseils", []) if isinstance(c, str) and c.strip()]
        if not liste:
            raise ValueError("aucun conseil")
        return Conseils(conseils=liste[:6])
    except (ollama.OllamaIndisponible, ValueError) as e:
        log.warning("Conseils de référence (Ollama indisponible : %s)", e)
        return Conseils(conseils=repli.conseils(d.situation), source="regles")


@app.post("/chat", response_model=ReponseChat, dependencies=[Depends(verifier_cle)])
async def chat(d: DemandeChat) -> ReponseChat:
    try:
        reponse = await ollama.discuter([m.model_dump() for m in d.messages], temperature=0.5)
        return ReponseChat(reponse=reponse.strip())
    except ollama.OllamaIndisponible as e:
        log.warning("Chat indisponible : %s", e)
        return ReponseChat(reponse=repli.REPONSE_CHAT, source="regles")
