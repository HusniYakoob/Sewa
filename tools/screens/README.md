# Screens Gallery

Every built screen, captured with sample data in light and dark, for the
owner to review. The pictures are published as the "Sewa screens" page.

- `mock/` is a local stand-in for Supabase (auth, REST, storage) with
  made-up Sri Lankan sample data in `fixtures.js`. Nothing here touches the
  live project.
- `gallery/screens.js` lists every screen: add new ones in the same commit
  as the screen itself.

## Run It

```bash
node tools/screens/mock/server.js &            # port 54399
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy \
  SUPABASE_SERVICE_ROLE_KEY=dummy npx next build
NEXT_PUBLIC_SUPABASE_URL=http://localhost:54399 NEXT_PUBLIC_SUPABASE_ANON_KEY=dummy \
  SUPABASE_SERVICE_ROLE_KEY=dummy npx next start -p 3457 &
cd tools/screens/gallery
node capture.js app            # or: node capture.js app key1,key2
node capture.js console
NEW=key1,key2 LATEST="Job Day" node build.js   # writes index.html beside shots/
```

The pictures (`shots/`) and `index.html` are build output and are not
committed.
