# Service catalog and email artwork

## Services and subservices

`design/service-art-catalog.json` contains the 25 seeded main services and five additions. Each has two named subservices in this design catalog and a shared Other illustration. Additions are marked `proposed`. The interactive prototype shows all 30 categories and their individual subservice cards.

The repository seeds main categories. Live subservice records appear with their matched art. The category page also shows the designed subservices with dedicated images and opens a search within the category when an exact live record is missing. Home links open the category view. If the live catalog has an Other entry, the tile opens that filter. Otherwise it opens services without a subcategory. Publishing new catalog records requires catalog administration.

## Email art

- The existing payout-paid email displays `/media/email/payout-sent.jpg` above the message. The existing event, recipient, payout amount and delivery rules still control the email.
- `email/reset-password.html` is the recovery email template for Supabase Auth. It keeps the existing `{{ .Token }}` code and references the deployed `/media/email/reset-password.jpg`. Apply the HTML in the hosted project's reset-password template to use the new art in outgoing recovery emails. The preview shows a sample code.
- The HTML uses visible copy for instructions and status, so the email still works when a mail client hides remote images.
