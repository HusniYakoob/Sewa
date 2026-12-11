# Sewa illustrations

People and the task lead the imagery. The welcome, authentication, service and campaign illustrations use fine paper grain, quiet backgrounds and a range of Sri Lankan skin tones from light warm brown through tan and deep brown. Everyday clothing and workwear anchor the people scenes. Service scenes show a specific task, with tools and expressions recognizable at card size.

## Illustration palette

| Role | Color |
| --- | --- |
| Evergreen silhouettes and shadows | `#103928` |
| Pine secondary shapes | `#237852` |
| Lime focus and positive details | `#94EA66` and `#B6D44D` |
| Warm cream surfaces | `#F3E4CB` |
| Mint paper background | `#E6EFE2` |
| Small gold accents | `#E8BE61` |

Use **No Listings**, **No Bookings**, and **No Messages** as the color and texture references for illustrated icons. Put the meaning of errors, warnings and success in the accompanying label and status treatment. The decorative art uses the same palette across states.

## Catalog and placement

- The handoff covers **30 main services**, including five additions, and **60 named subservices**, each with its own illustration. Every main service also has an **Other** entry with the shared request illustration. See [the catalog and activation notes](CATALOG_ART.md).
- Give artwork a responsive frame and use `object-fit: contain` for welcome, campaigns, category cards and service media. Use the same treatment in light and dark mode. Keep the portrait welcome artwork for the desktop panel. The carousel cross-fades without scaling the picture.
- Use app WebP illustrations and transparent PNG icons from `prototype/media/`. Use the high-resolution exports under `design/illustration-4k/` for design handoff and sharing. They have a 3,840-pixel long edge and preserve source aspect ratios and icon transparency. The size manifest records the native input dimensions and the upscaled output dimensions for each file.
- The protected reset code email uses a phone and masked password illustration. The payout confirmation uses an evergreen wallet, a lime check and lime, pine, cream and gold confetti. Use the compressed 2:1 JPEGs at email display size. See [email integration](CATALOG_ART.md#email-art).

The full sheets and original generated images are in `design/illustration-masters/`. App images and email JPEGs remain sized for their display surfaces so thumbnails load quickly.
