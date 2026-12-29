# Note de release — Gzeu/repo-context

Bump sugerat din mesajele de commit: **patch** (major = schimbări incompatibile, minor = funcționalități noi, patch = corecții).
Tag sugerat: verifică local cu `git tag --sort=-v:refname | head -5` și alege următoarea versiune; dacă e primul release, începe cu v1.0.0.

## 🔧 Altele
- Merge pull request #1 from Gzeu/lab/evolve-6v89ri
- evoluție cod (îmbunătățire AI (validată de CI))
- fișiere de bază + corecții CI
- cod, teste și CI pentru repo-context
- Generează context compact Markdown/JSON al unui repo pentru agenți AI — arbore, scripturi, comenzi CI, env, TODO-uri. Zero dependențe.

