# Accuracy evaluation

Measures how often the whole pipeline (photo -> cleanup -> OCR -> understanding) gets the answers right.

    python3 make_dataset.py 20 99      # easy printed documents with known answers (seed 99)
    python3 make_stress.py 20 77       # harder: other notations, brand names, messy layouts, poor photos
    python3 run_eval.py data           # or data_stress
Needs: Tesseract (command line), Python with pillow and numpy, Node.

Two numbers are reported for each set: end-to-end (image -> answer) and parser-only (perfect text -> answer). The gap between them is the OCR error.

## Using real documents
Put each anonymised document as `name.jpg` with `name.json` (same fields as the generated JSON: type, medicines, conditions, labs, followUpDays, text) in a folder and run `python3 run_eval.py yourfolder`.
Only real, anonymised documents with permission tell you how the app performs for real patients. The generated sets are optimistic: the documents were written by the same team that wrote the reader.

Results of the last run are in `results/`.
