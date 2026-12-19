import React, { useState } from "react";
import { View, Text, TouchableOpacity, TextInput, Linking, Alert, ActivityIndicator } from "react-native";

type Job = { id: string; title: string; company: string; source: string; url: string };

const C = { panel: "#151515", white: "#F5F5F5", muted: "#A6A6A6", green: "#8DDBA5", bg: "#080808", line: "#292929" };
const WAIT = 10 * 60 * 1000; // ces services gratuits limitent les requêtes
const LINKS = (q: string) => [
  ["Upwork", "https://www.upwork.com/nx/search/jobs/?q=" + encodeURIComponent(q)],
  ["LinkedIn (à distance)", "https://www.linkedin.com/jobs/search/?f_WT=2&keywords=" + encodeURIComponent(q)],
  ["Google", "https://www.google.com/search?q=" + encodeURIComponent(q + " remote job Africa")],
];

const Card = ({ children }: any) => <View style={{ backgroundColor: C.panel, borderRadius: 16, padding: 15, marginBottom: 12, borderWidth: 1, borderColor: C.line }}>{children}</View>;
const Btn = ({ label, onPress }: any) => (
  <TouchableOpacity onPress={onPress} style={{ padding: 13, borderRadius: 12, borderWidth: 1, borderColor: "#666", alignItems: "center", marginTop: 8 }}>
    <Text style={{ color: C.white, fontWeight: "800" }}>{label}</Text>
  </TouchableOpacity>
);

async function getJson(url: string) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), 12000);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally { clearTimeout(t); }
}

export default function Radar() {
  const [q, setQ] = useState("translation");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [last, setLast] = useState(0);

  const open = (url: string) => Linking.openURL(url).catch(() => Alert.alert("Lien impossible à ouvrir"));

  const search = async () => {
    const term = q.trim();
    if (!term) { setMsg("Entrez un mot-clé (ex. translation, French, Swahili)."); return; }
    if (Date.now() - last < WAIT) { setMsg("Patientez quelques minutes entre deux recherches."); return; }
    setBusy(true); setMsg("");
    const [a, b] = await Promise.allSettled([
      getJson("https://remotive.com/api/remote-jobs?limit=30&search=" + encodeURIComponent(term)),
      getJson("https://www.arbeitnow.com/api/job-board-api"),
    ]);
    const out: Job[] = [];
    if (a.status === "fulfilled") for (const j of (a.value.jobs || []).slice(0, 30)) out.push({ id: "r" + j.id, title: j.title, company: j.company_name, source: "Remotive", url: j.url });
    if (b.status === "fulfilled") {
      const w = term.toLowerCase();
      for (const j of (b.value.data || [])) if (j.remote && `${j.title} ${(j.tags || []).join(" ")}`.toLowerCase().includes(w)) out.push({ id: "a" + j.slug, title: j.title, company: j.company_name, source: "Arbeitnow", url: j.url });
    }
    setBusy(false);
    if (a.status === "rejected" && b.status === "rejected") { setMsg("Recherche impossible : vérifiez votre connexion ou réessayez plus tard."); return; }
    setJobs(out.slice(0, 40)); setLast(Date.now());
    setMsg(out.length ? `${Math.min(out.length, 40)} offre(s) trouvée(s).` : "Aucune offre pour ce mot-clé. Essayez un autre terme.");
  };

  return (
    <>
      <Text style={{ color: C.white, fontSize: 19, fontWeight: "800", marginBottom: 12 }}>Radar d'offres</Text>
      <Card>
        <Text style={{ color: C.muted, fontSize: 12, lineHeight: 18 }}>Le radar lit des offres publiques à distance. Vous vérifiez chaque offre et postulez vous-même. Ne payez jamais pour obtenir un travail.</Text>
        <TextInput value={q} onChangeText={setQ} placeholder="Mot-clé" placeholderTextColor="#777" autoCapitalize="none" style={{ color: C.white, borderBottomWidth: 1, borderColor: "#444", padding: 10, marginTop: 8 }} />
        <TouchableOpacity onPress={search} disabled={busy} style={{ padding: 13, borderRadius: 12, backgroundColor: C.white, alignItems: "center", marginTop: 8 }}>
          {busy ? <ActivityIndicator color={C.bg} /> : <Text style={{ color: C.bg, fontWeight: "800" }}>Chercher des offres</Text>}
        </TouchableOpacity>
        {msg ? <Text style={{ color: C.green, marginTop: 10 }}>{msg}</Text> : null}
      </Card>
      {jobs.map(j => (
        <Card key={j.id}>
          <Text style={{ color: C.white, fontWeight: "800" }}>{j.title}</Text>
          <Text style={{ color: C.muted, marginTop: 4 }}>{j.company} · {j.source}</Text>
          <Btn label="Ouvrir l'offre" onPress={() => open(j.url)} />
        </Card>
      ))}
      <Text style={{ color: C.white, fontSize: 16, fontWeight: "800", marginVertical: 8 }}>Chercher aussi sur</Text>
      <Card>
        {LINKS(q.trim() || "translation").map(([n, u]) => <Btn key={n} label={n} onPress={() => open(u)} />)}
        <Text style={{ color: C.muted, fontSize: 11, marginTop: 10 }}>Ces liens ouvrent le site dans votre navigateur : la recherche et la candidature restent faites par vous.</Text>
      </Card>
    </>
  );
}
