# LTACADEMY

LT Academy — SQL, Python და Excel კურსების პლატფორმა (Next.js + Supabase).

## ლოკალურად გაშვება

```bash
npm install
cp .env.example .env.local   # შემდეგ ჩაწერე Supabase-ის მნიშვნელობები
npm run dev
```

გახსენი http://localhost:3000

## გარემოს ცვლადები

| სახელი | სად ვიპოვო |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase -> Project Settings -> API -> Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase -> Project Settings -> API -> anon public key |

`.env.local` არასდროს ატვირთო GitHub-ზე (`.gitignore` უკვე გამორიცხავს).

## Vercel-ზე გაშვება

1. Vercel -> Add New -> Project -> აირჩიე ეს GitHub რეპოზიტორი.
2. Environment Variables-ში დაამატე ზემოთ მოცემული ორი ცვლადი.
3. Deploy.

Deploy-ის შემდეგ Supabase -> Authentication -> URL Configuration-ში
Site URL-ად და Redirect URLs-ში ჩაწერე Vercel-ის მისამართი.
