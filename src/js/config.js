/*
 * Site-wide contact details. Replace the placeholder values below with GRELA's
 * real details — every "Get a Quote" / "Contact" action on the site reads from here.
 */
export const CONTACT = {
  email: 'info@grela.example',      // TODO: replace with real address
  phone: '+00 000 000 0000',        // TODO: replace with real number
  whatsapp: '',                     // optional, digits only e.g. 9665XXXXXXXX
};

/*
 * Quote form destination. Paste the Google Apps Script "Web app" URL here
 * (see scripts/google-sheet-form.gs for the 5-minute setup). Each submission is then
 * saved as a row in your Google Sheet and emailed to you.
 * While this is empty, the form falls back to opening the visitor's email app.
 */
export const FORM_ENDPOINT = '';
