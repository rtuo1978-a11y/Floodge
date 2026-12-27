from typing import Literal

from pydantic import BaseModel, Field, field_validator

Niveau = Literal["FAIBLE", "MODERE", "ELEVE"]
Source = Literal["ollama", "regles"]


class DemandeAnalyse(BaseModel):
    description: str = Field(min_length=1, max_length=2000)
    niveau: Niveau
    commune: str | None = None

    @field_validator("description")
    @classmethod
    def description_non_vide(cls, valeur: str) -> str:
        valeur = valeur.strip()
        if not valeur:
            raise ValueError("La description ne peut pas être vide")
        return valeur

    @field_validator("commune")
    @classmethod
    def commune_normalisee(cls, valeur: str | None) -> str | None:
        if valeur is None:
            return None
        valeur = valeur.strip()
        return valeur or None


class AnalyseSignalement(BaseModel):
    graviteEstimee: Niveau
    credibilite: float = Field(ge=0, le=1, description="0 = douteux, 1 = très crédible")
    resume: str = Field(max_length=200)
    motsCles: list[str] = Field(default_factory=list, max_length=8)
    besoinSecours: bool
    source: Source = "ollama"


class DemandeTexteVocal(BaseModel):
    titre: str = Field(max_length=200)
    message: str = Field(max_length=2000)
    niveau: Literal["INFO", "VIGILANCE", "RISQUE", "DANGER"]
    commune: str | None = None

    @field_validator("titre", "message")
    @classmethod
    def champs_texte_non_vides(cls, valeur: str) -> str:
        valeur = valeur.strip()
        if not valeur:
            raise ValueError("Ce champ ne peut pas être vide")
        return valeur

    @field_validator("commune")
    @classmethod
    def commune_normalisee(cls, valeur: str | None) -> str | None:
        if valeur is None:
            return None
        valeur = valeur.strip()
        return valeur or None


class TexteVocal(BaseModel):
    texte: str
    source: Source = "ollama"


class DemandeConseils(BaseModel):
    situation: str = Field(min_length=1, max_length=1000)
    commune: str | None = None
    niveauRisque: str | None = None

    @field_validator("situation")
    @classmethod
    def situation_non_vide(cls, valeur: str) -> str:
        valeur = valeur.strip()
        if not valeur:
            raise ValueError("La situation ne peut pas être vide")
        return valeur

    @field_validator("commune", "niveauRisque")
    @classmethod
    def champs_optionnels_normalises(cls, valeur: str | None) -> str | None:
        if valeur is None:
            return None
        valeur = valeur.strip()
        return valeur or None


class Conseils(BaseModel):
    conseils: list[str]
    source: Source = "ollama"


class Message(BaseModel):
    role: Literal["user", "assistant"]
    content: str = Field(max_length=4000)


class DemandeChat(BaseModel):
    messages: list[Message] = Field(min_length=1, max_length=20)


class ReponseChat(BaseModel):
    reponse: str
    source: Source = "ollama"


TypeCause = Literal["CANIVEAU_BOUCHE", "ORDURES_CANAL", "CONSTRUCTION_BAS_FOND", "PONT_ABIME", "AUTRE"]


class AnalyseCause(BaseModel):
    """Avis sur la photo d'un « point noir ». L'IA aide le modérateur, elle ne valide rien."""

    causeVisible: bool
    typeEstime: TypeCause
    prioriteSuggeree: Literal["BASSE", "MOYENNE", "HAUTE", "URGENTE"]
    confiance: float = Field(ge=0, le=1)
    resume: str = Field(max_length=200)
    personneIdentifiable: bool = Field(description="Visage ou plaque d'immatriculation reconnaissable")
    source: Source = "ollama"


class AnalysePhoto(BaseModel):
    inondee: bool
    niveau: Niveau
    confiance: float = Field(ge=0, le=1)
    resume: str = Field(max_length=200)
    personnesEnDanger: bool = False
    source: Literal["ollama", "regles"] = "ollama"
