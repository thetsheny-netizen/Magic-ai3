import React, { useEffect, useState } from "react";
import { View, Text, TouchableOpacity, ScrollView, TextInput, Alert, Switch, Linking, Share, Platform, StatusBar as RNStatusBar } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import { StatusBar } from "expo-status-bar";
import Radar from "./Radar";

type Mission = { id: string; title: string; platform: string; rate: number; url?: string };
type Entry = { id: string; title: string; amount: number; hours: number; date: string; paid: boolean };

const C = { bg: "#080808", panel: "#151515", white: "#F5F5F5", muted: "#A6A6A6", green: "#8DDBA5", line: "#292929" };
const SITES = [
  { name: "TELUS Digital AI", url: "https://www.telusdigital.com" },
  { name: "CrowdGen / Appen", url: "https://crowdgen.com" },
  { name: "OneForma", url: "https://www.oneforma.com" },
  { name: "Outlier", url: "https://outlier.ai" },
];
const START: Mission[] = [
  { id: "1", title: "Traduction français → anglais", platform: "Ajout manuel", rate: 12 },
  { id: "2", title: "Évaluation de réponses IA", platform: "Exemple · à vérifier", rate: 8 },
  { id: "3", title: "Annotation de données", platform: "Exemple · à vérifier", rate: 7 },
];
const KEY = "magic-ai-state-v2";

// Le clavier français donne « 12,5 » : on accepte la virgule.
const num = (s: string) => { const n = parseFloat(String(s).replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const money = (n: number) => "$" + n.toFixed(2);
const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hms = (s: number) => [Math.floor(s / 3600), Math.floor((s % 3600) / 60), Math.floor(s % 60)].map(v => String(v).padStart(2, "0")).join(":");

const Btn = ({ label, onPress, outline = false }: any) => (
  <TouchableOpacity onPress={onPress} style={{ padding: 13, borderRadius: 12, backgroundColor: outline ? "transparent" : C.white, borderWidth: outline ? 1 : 0, borderColor: "#666", alignItems: "center", marginTop: 8 }}>
    <Text style={{ color: outline ? C.white : C.bg, fontWeight: "800" }}>{label}</Text>
  </TouchableOpacity>
);
const Card = ({ children }: any) => <View style={{ backgroundColor: C.panel, borderRadius: 16, padding: 15, marginBottom: 12, borderWidth: 1, borderColor: C.line }}>{children}</View>;
const H = ({ children }: any) => <Text style={{ color: C.white, fontSize: 19, fontWeight: "800", marginBottom: 12 }}>{children}</Text>;
const T = ({ children, style }: any) => <Text style={[{ color: C.muted }, style]}>{children}</Text>;
const Field = (p: any) => <TextInput placeholderTextColor="#777" {...p} style={{ color: C.white, borderBottomWidth: 1, borderColor: "#444", padding: 10, marginTop: 6 }} />;

export default function App() {
  const [tab, setTab] = useState("Accueil");
  const [missions, setMissions] = useState<Mission[]>(START);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [sessions, setSessions] = useState<Record<string, number>>({});
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());
  const [target, setTarget] = useState("64");
  const [hours, setHours] = useState("8");
  const [margin, setMargin] = useState("10");
  const [mobileOnly, setMobileOnly] = useState(true);
  const [followed, setFollowed] = useState<Record<string, boolean>>({});
  const [net, setNet] = useState<{ ok: boolean; type: string; gen?: string }>({ ok: true, type: "unknown" });
  const [loaded, setLoaded] = useState(false);
  const [mTitle, setMTitle] = useState(""); const [mRate, setMRate] = useState(""); const [mUrl, setMUrl] = useState("");
  const [fTitle, setFTitle] = useState(""); const [fAmount, setFAmount] = useState(""); const [fHours, setFHours] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        if (raw) {
          const d = JSON.parse(raw);
          setMissions(d.missions || START); setEntries(d.entries || []); setSessions(d.sessions || {});
          setStartedAt(d.startedAt ?? null); setTarget(d.target || "64"); setHours(d.hours || "8"); setMargin(d.margin ?? "10");
          setMobileOnly(d.mobileOnly ?? true); setFollowed(d.followed || {});
        }
      } catch {}
      setLoaded(true);
    })();
    return NetInfo.addEventListener(s => setNet({ ok: !!s.isConnected, type: s.type, gen: (s.details as any)?.cellularGeneration }));
  }, []);
  useEffect(() => {
    if (loaded) AsyncStorage.setItem(KEY, JSON.stringify({ missions, entries, sessions, startedAt, target, hours, margin, mobileOnly, followed })).catch(() => {});
  }, [loaded, missions, entries, sessions, startedAt, target, hours, margin, mobileOnly, followed]);
  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [startedAt]);

  const today = dayKey();
  const goal = num(target) || 64;
  const goalHours = num(hours) || 8;
  const floor = Math.max(0, goal - num(margin));
  const elapsed = startedAt ? Math.max(0, (now - startedAt) / 1000) : 0;
  const todaySecs = (sessions[today] || 0) + elapsed;
  const todayEarned = entries.filter(e => e.date === today).reduce((s, e) => s + e.amount, 0);
  const total = entries.reduce((s, e) => s + e.amount, 0);
  const paid = entries.filter(e => e.paid).reduce((s, e) => s + e.amount, 0);
  const progress = Math.min(100, (todayEarned / goal) * 100);
  const realRate = todaySecs > 36 ? todayEarned / (todaySecs / 3600) : 0;
  const week = [6, 5, 4, 3, 2, 1, 0].map(i => {
    const d = new Date(); d.setDate(d.getDate() - i); const k = dayKey(d);
    return { k, label: k.slice(5), sum: entries.filter(e => e.date === k).reduce((s, e) => s + e.amount, 0) };
  });
  const netLabel = !net.ok ? "Hors ligne" : net.type === "cellular" ? `Réseau mobile${net.gen ? " " + net.gen : ""}` : net.type === "wifi" ? "Wi-Fi" : "Connecté";

  const toggleTimer = () => {
    if (startedAt === null) { setNow(Date.now()); setStartedAt(Date.now()); return; }
    setSessions(v => ({ ...v, [today]: (v[today] || 0) + elapsed })); setStartedAt(null);
  };
  const addMission = () => {
    const rate = num(mRate);
    if (!mTitle.trim() || rate <= 0) { Alert.alert("Informations manquantes", "Entrez un titre et un tarif horaire valide."); return; }
    setMissions(v => [{ id: Date.now().toString(), title: mTitle.trim(), platform: "Ajout manuel", rate, url: mUrl.trim() || undefined }, ...v]);
    setMTitle(""); setMRate(""); setMUrl("");
  };
  const open = (url?: string) => { if (url) Linking.openURL(/^https?:\/\//.test(url) ? url : "https://" + url).catch(() => Alert.alert("Lien impossible à ouvrir")); };
  const addEntry = () => {
    const amount = num(fAmount);
    if (!fTitle.trim() || amount <= 0) { Alert.alert("Informations manquantes", "Entrez un titre et un montant valide."); return; }
    setEntries(v => [{ id: Date.now().toString(), title: fTitle.trim(), amount, hours: num(fHours), date: today, paid: false }, ...v]);
    setFTitle(""); setFAmount(""); setFHours("");
  };
  const exportCsv = () => {
    const rows = ["date,titre,montant_usd,heures,paye", ...entries.map(e => `${e.date},"${e.title.replace(/"/g, '""')}",${e.amount},${e.hours},${e.paid ? "oui" : "non"}`)];
    Share.share({ message: rows.join("\n") });
  };

  const nav = ["Accueil", "Missions", "Radar", "Revenus", "Paiements", "Réglages"];
  return (
    <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: Platform.OS === "android" ? RNStatusBar.currentHeight || 24 : 44 }}>
      <StatusBar style="light" />
      <View style={{ paddingHorizontal: 18, paddingBottom: 12, flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <View>
          <Text style={{ color: C.white, fontWeight: "900", fontSize: 22, letterSpacing: 2 }}>MAGIC AI</Text>
          <Text style={{ color: C.muted, fontSize: 10, letterSpacing: 2 }}>WORK • EARN • GROW</Text>
        </View>
        <View style={{ borderWidth: 1, borderColor: "#555", borderRadius: 20, padding: 7 }}><Text style={{ color: C.green, fontSize: 11, fontWeight: "800" }}>{netLabel.toUpperCase()}</Text></View>
      </View>
      <ScrollView contentContainerStyle={{ padding: 18, paddingTop: 4, paddingBottom: 30 }}>
        {tab === "Accueil" && <>
          <Card>
            <T style={{ fontSize: 11, fontWeight: "700" }}>OBJECTIF DU JOUR</T>
            <Text style={{ color: C.white, fontSize: 38, fontWeight: "900", marginTop: 5 }}>{money(todayEarned)} <Text style={{ fontSize: 16, color: C.muted }}>/ {money(goal)}</Text></Text>
            <View style={{ height: 8, backgroundColor: "#383838", borderRadius: 10, marginVertical: 12, overflow: "hidden" }}><View style={{ height: 8, width: `${progress}%`, backgroundColor: C.green }} /></View>
            <T>{progress.toFixed(0)}% atteint · reste {money(Math.max(0, goal - todayEarned))}</T>
            <T style={{ marginTop: 6 }}>Seuil minimum accepté : {money(floor)} · {todayEarned >= floor ? "atteint" : "reste " + money(floor - todayEarned)}</T>
            <T style={{ marginTop: 6 }}>Taux nécessaire : {money(goal / goalHours)}/h sur {goalHours} h · Taux réel : {realRate ? money(realRate) + "/h" : "—"}</T>
          </Card>
          <Card>
            <T style={{ fontSize: 11, fontWeight: "700" }}>SESSION DE TRAVAIL</T>
            <Text style={{ color: C.white, fontSize: 32, fontWeight: "900", marginTop: 5 }}>{hms(todaySecs)}</Text>
            <Btn label={startedAt === null ? "Démarrer la session" : "Arrêter la session"} onPress={toggleTimer} />
          </Card>
          {mobileOnly && net.type === "wifi" && <Card><T>Vous êtes en Wi-Fi alors que « connexion mobile prioritaire » est activée dans les réglages.</T></Card>}
          <H>7 derniers jours</H>
          <Card>{week.map(d => (
            <View key={d.k} style={{ flexDirection: "row", alignItems: "center", marginVertical: 4 }}>
              <T style={{ width: 50, fontSize: 12 }}>{d.label}</T>
              <View style={{ flex: 1, height: 8, backgroundColor: "#383838", borderRadius: 8, overflow: "hidden" }}><View style={{ height: 8, width: `${Math.min(100, (d.sum / goal) * 100)}%`, backgroundColor: d.sum >= goal ? C.green : "#888" }} /></View>
              <T style={{ width: 70, textAlign: "right", fontSize: 12 }}>{money(d.sum)}</T>
            </View>))}
          </Card>
          <T style={{ fontSize: 12 }}>Les montants sont saisis par vous : MAGIC AI ne les garantit pas et n'encaisse rien automatiquement.</T>
        </>}

        {tab === "Missions" && <>
          <H>Plateformes à suivre</H>
          {SITES.filter(s => followed[s.name]).length === 0 && <T style={{ marginBottom: 12 }}>Activez vos plateformes dans Réglages pour les ouvrir d'ici.</T>}
          {SITES.filter(s => followed[s.name]).map(s => <Card key={s.name}><Text style={{ color: C.white, fontWeight: "800" }}>{s.name}</Text><Btn label="Ouvrir le site officiel" outline onPress={() => open(s.url)} /></Card>)}
          <H>Ajouter une mission</H>
          <Card>
            <Field value={mTitle} onChangeText={setMTitle} placeholder="Nom de la mission" />
            <Field value={mRate} onChangeText={setMRate} placeholder="Tarif estimé en USD par heure" keyboardType="decimal-pad" />
            <Field value={mUrl} onChangeText={setMUrl} placeholder="Lien (facultatif)" autoCapitalize="none" keyboardType="url" />
            <Btn label="Ajouter à ma liste" onPress={addMission} />
          </Card>
          {missions.map(m => (
            <Card key={m.id}>
              <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 8 }}>
                <Text style={{ color: C.white, fontWeight: "800", flex: 1 }}>{m.title}</Text>
                <Text style={{ color: C.green, fontWeight: "900" }}>{money(m.rate)}/h*</Text>
              </View>
              <T style={{ marginTop: 5 }}>{m.platform}</T>
              {m.url ? <Btn label="Ouvrir le lien" outline onPress={() => open(m.url)} /> : null}
              <Btn label="Enregistrer un gain" outline onPress={() => { setFTitle(m.title); setTab("Revenus"); }} />
              <Btn label="Retirer de la liste" outline onPress={() => setMissions(v => v.filter(x => x.id !== m.id))} />
            </Card>))}
          <T style={{ fontSize: 11 }}>* Tarif indicatif, non garanti. Vérifiez votre éligibilité dans votre pays avant de postuler.</T>
        </>}

        {tab === "Radar" && <Radar />}

        {tab === "Revenus" && <>
          <H>Ajouter un gain</H>
          <Card>
            <Field value={fTitle} onChangeText={setFTitle} placeholder="Titre (mission, client…)" />
            <Field value={fAmount} onChangeText={setFAmount} placeholder="Montant reçu ou confirmé (USD)" keyboardType="decimal-pad" />
            <Field value={fHours} onChangeText={setFHours} placeholder="Heures passées (facultatif)" keyboardType="decimal-pad" />
            <Btn label="Enregistrer" onPress={addEntry} />
          </Card>
          <Card>
            <T>TOTAL ENREGISTRÉ</T>
            <Text style={{ color: C.green, fontSize: 34, fontWeight: "900" }}>{money(total)}</Text>
            <T style={{ marginTop: 5 }}>Payé : {money(paid)} · En attente : {money(total - paid)}</T>
          </Card>
          {entries.length > 0 && <Btn label="Exporter en CSV" outline onPress={exportCsv} />}
          <View style={{ height: 12 }} />
          {entries.length === 0 ? <T>Aucun revenu enregistré pour le moment.</T> : entries.map(e => (
            <Card key={e.id}>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ color: C.white, fontWeight: "700", flex: 1 }}>{e.title}</Text>
                <Text style={{ color: C.green, fontWeight: "900" }}>{money(e.amount)}</Text>
              </View>
              <T style={{ fontSize: 12, marginTop: 6 }}>{e.date}{e.hours ? ` · ${e.hours} h` : ""} · {e.paid ? "Paiement reçu" : "En attente de paiement"}</T>
              <Btn label={e.paid ? "Paiement confirmé (annuler)" : "Marquer comme payé"} outline onPress={() => setEntries(v => v.map(x => x.id === e.id ? { ...x, paid: !x.paid } : x))} />
              <Btn label="Supprimer" outline onPress={() => Alert.alert("Supprimer ce revenu ?", "Cette action est définitive.", [{ text: "Annuler", style: "cancel" }, { text: "Supprimer", style: "destructive", onPress: () => setEntries(v => v.filter(x => x.id !== e.id)) }])} />
            </Card>))}
        </>}

        {tab === "Paiements" && <>
          <H>Moyens de paiement</H>
          {[["Airtel Visa", "Carte bancaire — disponibilité selon les conditions d'Airtel et de la plateforme."], ["Binance", "USDT / USDC — vérifiez le réseau et l'adresse avant chaque transfert."], ["Airtel Money RDC", "Portefeuille mobile — réception internationale selon l'opérateur."]].map(([n, d]) => (
            <Card key={n}><Text style={{ color: C.white, fontWeight: "800", fontSize: 16 }}>{n}</Text><T style={{ marginTop: 5 }}>{d}</T><Text style={{ color: C.green, fontSize: 11, marginTop: 8 }}>À configurer · non connecté</Text></Card>))}
          <Card><Text style={{ color: C.white, fontWeight: "800" }}>Important</Text><T style={{ marginTop: 7, lineHeight: 19 }}>MAGIC AI ne collecte jamais vos numéros de carte, codes PIN, mots de passe ou phrases de récupération, et ne déclenche aucun retrait.</T></Card>
        </>}

        {tab === "Réglages" && <>
          <H>Préférences</H>
          <Card>
            <Text style={{ color: C.white, fontWeight: "700" }}>Objectif journalier (USD)</Text>
            <Field value={target} onChangeText={setTarget} keyboardType="decimal-pad" />
            <Text style={{ color: C.white, fontWeight: "700", marginTop: 16 }}>Heures de travail par jour</Text>
            <Field value={hours} onChangeText={setHours} keyboardType="decimal-pad" />
            <Text style={{ color: C.white, fontWeight: "700", marginTop: 16 }}>Marge de perte acceptée par jour (USD)</Text>
            <Field value={margin} onChangeText={setMargin} keyboardType="decimal-pad" />
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 18 }}>
              <Text style={{ color: C.white }}>Connexion mobile prioritaire</Text><Switch value={mobileOnly} onValueChange={setMobileOnly} />
            </View>
          </Card>
          <H>Plateformes</H>
          <Card>
            {SITES.map(s => (
              <View key={s.name} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 9 }}>
                <Text style={{ color: C.white }}>{s.name}</Text>
                <Switch value={!!followed[s.name]} onValueChange={v => setFollowed(p => ({ ...p, [s.name]: v }))} />
              </View>))}
            <T style={{ fontSize: 11, marginTop: 8 }}>Suivre une plateforme ne veut pas dire qu'elle accepte votre compte.</T>
          </Card>
          <Card><Text style={{ color: C.white, fontWeight: "800" }}>Confidentialité</Text><T style={{ marginTop: 7, lineHeight: 19 }}>Les données restent sur l'appareil. Aucun compte serveur, aucune synchronisation cloud.</T></Card>
        </>}
      </ScrollView>
      <View style={{ flexDirection: "row", backgroundColor: "#101010", borderTopWidth: 1, borderColor: C.line, paddingVertical: 8 }}>
        {nav.map(n => (
          <TouchableOpacity key={n} onPress={() => setTab(n)} style={{ flex: 1, alignItems: "center", paddingVertical: 7 }}>
            <Text style={{ color: tab === n ? C.white : C.muted, fontSize: 10, fontWeight: tab === n ? "900" : "500" }}>{n}</Text>
            <View style={{ height: 3, width: 18, backgroundColor: tab === n ? C.white : "transparent", borderRadius: 3, marginTop: 5 }} />
          </TouchableOpacity>))}
      </View>
    </View>
  );
}
