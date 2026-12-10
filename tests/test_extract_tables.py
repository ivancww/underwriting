import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import fitz

ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / 'scripts' / 'extract_tables.py'

class ExtractionTest(unittest.TestCase):
    def test_extracts_pages_and_refuses_to_overwrite(self):
        with tempfile.TemporaryDirectory() as tmp:
            source, output = Path(tmp) / 'sample.pdf', Path(tmp) / 'tables.json'
            pdf = fitz.open()
            for i in range(2):
                page = pdf.new_page()
                page.insert_text((72,72), f'Synthetic page {i + 1}')
            pdf.save(source)
            result = subprocess.run([sys.executable,str(SCRIPT),'--source',str(source),'--output',str(output)], capture_output=True,text=True)
            self.assertEqual(result.returncode,0,result.stderr)
            data = json.loads(output.read_text())
            self.assertEqual(data['physical_page_count'],2)
            self.assertEqual([p['pdf_page'] for p in data['pages']],[1,2])
            self.assertEqual(data['status'],'UNVERIFIED — NOT FOR UNDERWRITING')
            content = output.read_bytes()
            result = subprocess.run([sys.executable,str(SCRIPT),'--source',str(source),'--output',str(output)],capture_output=True,text=True)
            self.assertNotEqual(result.returncode,0)
            self.assertEqual(output.read_bytes(),content)

    def test_rejects_output_inside_public_repository(self):
        result = subprocess.run([sys.executable,str(SCRIPT),'--source','irrelevant.pdf','--output',str(ROOT/'do-not-write.json')],capture_output=True,text=True)
        self.assertNotEqual(result.returncode,0)
        self.assertIn('outside the repository',result.stderr)
        self.assertFalse((ROOT/'do-not-write.json').exists())

if __name__ == '__main__':
    unittest.main()
