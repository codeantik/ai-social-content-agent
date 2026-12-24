"""POST /transcribe — Whisper transcription, multipart audio upload."""

from fastapi import APIRouter, File, UploadFile
from openai import OpenAI
from pydantic import BaseModel

router = APIRouter()

_client: OpenAI | None = None


def _get_client() -> OpenAI:
    global _client
    if _client is None:
        _client = OpenAI()
    return _client


class TranscribeResponse(BaseModel):
    text: str


_MIME_TO_EXT = {
    "audio/webm": ".webm",
    "video/webm": ".webm",
    "audio/ogg": ".ogg",
    "audio/mp4": ".mp4",
    "audio/mpeg": ".mp3",
    "audio/wav": ".wav",
}


@router.post("/transcribe", response_model=TranscribeResponse)
def transcribe(audio: UploadFile = File(...)) -> TranscribeResponse:
    data = audio.file.read()
    mime = (audio.content_type or "").split(";")[0]  # browsers append ";codecs=..."
    file = (f"audio{_MIME_TO_EXT.get(mime, '.webm')}", data)
    text = _get_client().audio.transcriptions.create(model="whisper-1", file=file).text.strip()
    return TranscribeResponse(text=text)
