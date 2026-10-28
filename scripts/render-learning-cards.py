"""Render checked card fronts for the chat. Usage: python render-learning-cards.py "/path/to/Card Front.pdf""""
import hashlib
import json
from pathlib import Path
import sys

import pdfplumber


def render(source: Path) -> None:
    root = Path(__file__).resolve().parent.parent
    library = json.loads((root / 'data/care_companion_card_library.json').read_text())
    digest = hashlib.sha256(source.read_bytes()).hexdigest()
    if digest != library['verification']['source_sha256']:
        raise ValueError('PDF does not match the visually verified library; review the new revision first.')
    relative = Path('learning-cards') / digest[:12]
    output = root / 'public' / relative
    output.mkdir(parents=True, exist_ok=True)
    assets = []
    with pdfplumber.open(source) as pdf:
        for card in library['cards']:
            # Select by reviewed provenance, not filename order or model output.
            page = pdf.pages[card['pdf_page'] - 1]
            image = page.to_image(resolution=96, antialias=True).original.convert('RGB')
            target = output / f"{card['id']}.webp"
            image.save(target, 'WEBP', lossless=True, method=6)
            assets.append({
                'id': card['id'], 'pdf_page': card['pdf_page'],
                'url': '/' + (relative / target.name).as_posix(),
                'width': image.width, 'height': image.height,
                'sha256': hashlib.sha256(target.read_bytes()).hexdigest(),
            })
    manifest = {'source_sha256': digest, 'images': assets}
    (root / 'data/card-image-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')
    print(f'Rendered {len(assets)} card fronts into {output}')


if __name__ == '__main__':
    if len(sys.argv) != 2:
        raise SystemExit('Usage: render-learning-cards.py /path/to/Card Front.pdf')
    render(Path(sys.argv[1]))
