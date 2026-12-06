<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/bae4383e-09e1-4317-8f2f-94a018c83c73

## Run Locally

**Prerequisites:**  Node.js


1. Install dependencies:
   `npm install`
2. Set the `GEMINI_API_KEY` in [.env.local](.env.local) to your Gemini API key
3. Run the app:
   `npm run dev`

## Teacher Roster Management

In the Teacher Dashboard, open **Register Student** to add an individual student or import a roster. For PDF import, select the class division and upload a searchable roll-call PDF with each PRN followed by the student's name. Review the extracted names and remove duplicate rows before saving. PDF parsing happens in the browser; scanned image PDFs are not OCR-processed. New students use their ERP/PRN as the initial password.

To manage an existing student, open **View Details** from the student list. Change the division directly in the student panel or use **Edit Details** to update the name. **Delete Student** permanently removes the student and their saved lab/activity data; the confirmation requires the teacher to type the student's ERP/PRN.
