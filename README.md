This report details the design and implementation of an automated Voter List PDF Processing System that converts scanned voter registration PDFs into structured, queryable Excel data. The system leverages Optical Character Recognition (OCR), background job queuing, and batch processing to efficiently handle high-volume voter data extraction while maintaining system reliability and scalability.

 # Key Achievements
✅ Automated End-to-End Processing: Complete workflow from PDF upload to structured Excel export

✅ Non-Blocking Architecture: Redis + Bull Queue enables concurrent processing without server bottlenecks

✅ Language Support: Marathi OCR capability for regional voter lists

✅ Batch Processing: Configurable page-range processing for optimal resource management

✅ Data Integrity: Structured JSON parsing with regex-based validation

✅ Production Ready: Error handling, file management, and scalability built-in



# Detailed Workflow
Phase 1: Request intake (non-blocking upload)

Phase 2: Background processing (5-step pipeline)

Step-by-step code examples

Data transformation samples (Marathi text → JSON → Excel)


# Each of the 6 core modules explained:

server.js - API entry point

worker.js - Orchestration engine

pdfToImage.js - PDF rendering

ocrService.js - Text extraction (Marathi support)

voterParser.js - Regex-based parsing with examples

excelExport.js - Excel generation with append mode

# Technology Stack Justification
| Component      | Choice       | Why                                     |
| -------------- | ------------ | --------------------------------------- |
| PDF Processing | pdf-poppler  | Best rendering quality for scanned docs |
| OCR Engine     | Tesseract.js | Open-source, offline, language-specific |
| Job Queue      | Bull + Redis | Non-blocking, scalable, Node.js native  |
| Data Format    | Exceljs      | Client requirement, familiar            |


# Scalability Strategy
Current: Single worker, 1 PDF/10 mins
Production: 3-5 workers via horizontal scaling


# 📋 Prerequisites
Before you can run this project, you must install the following global dependencies:

1. System Tools
Node.js: v18.0.0 or higher.

Tesseract OCR:

Install the Tesseract engine.

Crucial: Download and include the Marathi (mar) language data pack during installation.

Ensure tesseract is added to your System Environment Variables (PATH).

Poppler (pdftoppm): Required for high-quality PDF-to-Image conversion.

Windows users: Download from Poppler for Windows.

Redis Server: Required for the Bull Queue to manage processing jobs.

MongoDB: Used for storing voter records as a database backup.



🛠️ Core Module Breakdown

1. worker.js (Orchestration)
The heart of the system. It manages the batching logic and ensures that if one page fails, the entire process doesn't crash.

Feature: Implements "Smart Skipping" by pre-scanning the top 15% of a page to detect if it's a data page or an empty map/index page.

2. ocrService.js (Text Extraction)
Optimized for the Marathi script.Strategy: Uses image sharpening ($sigma$ adjustments) before Tesseract processing to reduce noise in scanned documents.
3. voterParser.js (The Regex Engine)
This module handles the heavy lifting of Marathi text parsing.

Fuzzy Matching: Captures variations of labels like "वडिलांचे" vs "वडीलांचे".

Logic: Uses Positive Lookaheads to stop capturing names before they bleed into the "House Number" or "Age" fields.
-------------------------------------------------------------------------------------------------------------------

🚦 How to Use

1. Configure the Range
Open worker.js and set the static page range you wish to process:
const START_PAGE = 12;
const TOTAL_PAGES = 40;
const BATCH_SIZE = 5;

2. Start Services
Ensure Redis and MongoDB are running on your machine.

# Start your local Redis server
redis-server

3. Start the Worker
Run the worker script to begin listening for jobs:

node worker.js


🔍 Debugging the Extraction
Since OCR can be messy, this project includes a Per-Page Log feature:

Navigate to images/[PDF_NAME]/batch_X_Y/.

You will find a file named page-X_extracted.txt.

This file shows:

RAW TEXT: Exactly what the OCR "saw" (useful for fixing regex).

PARSED JSON: The final data that was sent to Excel.

-------------------------------------------------------------------------------------------------------------------


1. 📂 Project Structure Map
New users need to know where the "brain" of the project lives. Add a visual map:
.
├── services/
│   ├── pdfToImage.js    # PDF rendering logic
│   ├── ocrService.js    # Tesseract configuration
│   ├── voterParser.js   # Regex & Marathi text logic
│   └── excelExport.js   # ExcelJS implementation
├── images/              # [Auto-generated] Batch PNGs & Text Logs
├── logs/                # [Auto-generated] System operation logs
├── server.js            # API entry point
├── worker.js            # Main background processor
└── package.json


Your README is already very professional and covers the technical "how-to" perfectly. However, to make it truly production-ready and helpful for other developers (or your future self), there are three critical sections you should add: Troubleshooting Common OCR Errors, Image Pre-processing details, and a Project Directory Map.

Here are the specific sections I recommend adding to your README.md to make it complete:

1. 📂 Project Structure Map
New users need to know where the "brain" of the project lives. Add a visual map:

Plaintext

.
├── services/
│   ├── pdfToImage.js    # PDF rendering logic
│   ├── ocrService.js    # Tesseract configuration
│   ├── voterParser.js   # Regex & Marathi text logic
│   └── excelExport.js   # ExcelJS implementation
├── images/              # [Auto-generated] Batch PNGs & Text Logs
├── logs/                # [Auto-generated] System operation logs
├── server.js            # API entry point
├── worker.js            # Main background processor
└── package.json


2. 🛠️ Image Pre-processing Details
OCR accuracy depends heavily on how the image is "fed" to the engine. Adding this explains why the code works:

DPI Scaling: We use a scale of 3.0 (300 DPI equivalent) to ensure Marathi characters aren't blurry.

Column Isolation: The script crops the page into three distinct vertical segments to prevent Tesseract from reading across different voter boxes.

Safety Guards: Every crop uses a SAFETY_GAP to prevent "box outside rectangle" errors in the Leptonica engine.



3. ⚙️ How It Works
The system follows a modular "Pipeline" architecture. Instead of processing a whole PDF at once (which would crash the system memory), it breaks the task into manageable micro-steps.

1. The Processing Pipeline (Macro Level)
The project is built on a Producer-Consumer model using a background queue.

Job Ingestion: When a PDF is submitted, the system adds a job to Redis. This allows the server to remain responsive while the heavy OCR work happens in the background.

High-Resolution Rendering: We use pdf-poppler to convert PDF pages into PNG images at 300 DPI. This high resolution is mandatory for Marathi script, as standard 72 DPI rendering causes characters like 'ि' and 'ी' to blur together.

Memory-Safe Batching: The worker.js processes the PDF in "Batches" (defined by BATCH_SIZE). It only loads a few pages into memory at a time, allowing it to process 100+ page documents on standard hardware.

2. The Extraction Logic (Micro Level)
Once a page is converted to an image, the system performs a three-step extraction:

A. Smart Header Scanning
To save CPU resources, the worker first crops the top 15% of the page and runs a "Fast OCR" check.

If it finds an EPIC ID pattern (e.g., ABC1234567) or the keyword "मतदार", it proceeds.

If the page is a Map, Index, or Instruction page, it automatically skips the heavy column processing.

B. Precision 3-Column Cropping
Voter lists are arranged in three vertical columns. OCR engines fail if they read text horizontally across these columns.

Dynamic Math: The system calculates the width of the page, subtracts narrow margins (2.6% left, 5% right), and divides the remaining area into 3 equal strips.

Boundary Protection: We apply a SAFETY_GAP of 2 pixels. This ensures the cropping rectangle never touches the literal edge of the image, which prevents the Tesseract "Leptonica" error (box outside rectangle).

C. Fuzzy Regex Parsing
Marathi OCR is rarely 100% perfect. Our voterParser.js uses Fuzzy Logic to catch data:

Label Resilience: It looks for multiple variations of the same word (e.g., वडिलांचे, वडीलांचे, or वडिांचे) to ensure the Father's/Husband's name is always captured.

Anchor Points: It uses "Lookaheads" to stop capturing names as soon as it sees keywords like "घर क्रमांक" or "वय".

3. Data Safety & Export
Excel Persistence: Data is appended to VoterList.xlsx after every batch.

Emergency Backups: If the Excel file is locked (opened by the user), the system detects the EBUSY error and automatically saves a backup.json file in the batch folder. No OCR data is ever lost due to a file lock.