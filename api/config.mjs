// Configuration publique des comptes FOSTA (adresse de la base et clé publique « anon »).
// Ces deux valeurs sont faites pour être lues par le navigateur ; la clé service ne sort jamais d'ici.
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers: { "Content-Type": "application/json; charset=utf-8", ...headers } });

export function GET() {
  const url = process.env.SUPABASE_URL || "";
  const anon = process.env.SUPABASE_ANON_KEY || "";
  if (!url || !anon) return json({ actif: false }, 200, { "Cache-Control": "no-store" });
  return json({ actif: true, url, anon }, 200, { "Cache-Control": "public, max-age=300" });
}
