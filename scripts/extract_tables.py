#!/usr/bin/env python3
"""Extract a private PDF's detected table geometry; output is unverified.

This produces NO underwriting decisions. Layout and text detection are lossy.
Always compare each row, span, footnote and product to the original page.
"""
import argparse
import hashlib
import json
from pathlib import Path
import fitz


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--source', required=True, type=Path)
    parser.add_argument('--output', required=True, type=Path)
    args = parser.parse_args()
    repo = Path(__file__).resolve().parents[1]
    output = args.output.resolve()
    if output == repo or repo in output.parents:
        parser.error('Output must be outside the repository')
    source = args.source.resolve()
    if output == source:
        parser.error('Output must not overwrite the source')
    if output.exists():
        parser.error('Refusing to overwrite an existing output')
    with fitz.open(source) as pdf:
        pages = []
        table_count = 0
        for number, page in enumerate(pdf, 1):
            tables = []
            for table in page.find_tables().tables:
                rows = table.extract()
                tables.append({'bbox':list(table.bbox), 'rows':rows, 'review':'unverified'})
            table_count += len(tables)
            pages.append({'pdf_page':number, 'tables':tables, 'review':'not reviewed'})
        result = {
            'status':'UNVERIFIED — NOT FOR UNDERWRITING',
            'warning':'Detected tables can omit, split or merge cells, footnotes, images and headings. This is not a structured, independently verified ruleset.',
            'source_sha256':hashlib.sha256(source.read_bytes()).hexdigest(),
            'physical_page_count':len(pages),
            'pages':pages,
        }
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(json.dumps(result,ensure_ascii=False,indent=2), encoding='utf-8')
        print(f'Pages processed: {len(pages)}; detected table regions: {table_count}; all unverified.')

if __name__ == '__main__':
    main()
