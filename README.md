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

## ადმინის გვერდი

`/admin` გვერდზე შესვლა შეუძლია მხოლოდ მომხმარებელს, რომლის `profiles.role` არის `admin`.
ადმინობას ამოწმებს ბაზაში `public.is_admin()` ფუნქცია და RLS პოლისები (`courses_admin`, `modules_admin`, `lessons_admin`).

როლის მიცემა (Supabase SQL Editor):

```sql
update public.profiles
set role = 'admin'
where id = (select id from auth.users where email = 'ელფოსტა@example.com');
```

ადმინის გვერდიდან შეიძლება კურსების, მოდულებისა და გაკვეთილების დამატება, შეცვლა, გამოქვეყნება და წაშლა.
ახალი კურსი და მოდული ავტომატურად გამოუქვეყნებელია, სანამ ადმინი არ ჩართავს.
