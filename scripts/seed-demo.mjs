// Demonstração completa do Pulso por nicho: clínica médica (Dra. Helena), odontologia (OdontoPrime) e fisioterapia (Fisio Equilíbrio).
// Popula pacientes, fila do dia, prontuários por especialidade, financeiro, orçamentos, contratos, vínculos SUS/BPA e conversas de WhatsApp simulado.
import crypto from "node:crypto";
import { hashPassword } from "../server/db.mjs";
import { createApp } from "../server/index.mjs";
import { seedDatabase } from "../server/seed.mjs";
import { ensureDemoDay } from "../server/demo-day.mjs";
import { mapeamentoPadrao } from "../server/prefeituras.mjs";
import { syncDatasusPackage } from "../server/datasus.mjs";

const { db } = await createApp({ dbPath: process.env.PULSO_DB_PATH, silent: true });
db.exec("PRAGMA busy_timeout = 15000;");

if ((db.prepare("SELECT COUNT(*) AS c FROM clinics").get()?.c || 0) === 0) {
  seedDatabase(db);
}

const jaTinhaFisio = Boolean(db.prepare("SELECT 1 FROM clinics WHERE id = 'cli_fisio'").get());

const NOW = new Date();
const id = (p) => `${p}_${crypto.randomBytes(6).toString("hex")}`;
const pad = (n) => String(n).padStart(2, "0");
const sp = (d) => {
  const s = new Date(d.getTime() - 3 * 3600e3);
  return `${s.getUTCFullYear()}-${pad(s.getUTCMonth() + 1)}-${pad(s.getUTCDate())}T${pad(s.getUTCHours())}:${pad(s.getUTCMinutes())}:00-03:00`;
};
const spDia = (d) => sp(d).slice(0, 10);
const spMin = (NOW.getUTCHours() * 60 + NOW.getUTCMinutes() - 180 + 1440) % 1440;
const relogio = new Date(NOW.getTime() + (Math.min(Math.max(spMin, 9 * 60 + 30), 17 * 60 + 30) - spMin) * 60000);
const min = (n) => new Date(relogio.getTime() + n * 60000);
const dias = (n, h = 9, m = 0) => {
  const base = new Date(NOW.getTime() - 3 * 3600e3);
  return new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + n, h + 3, m));
};

let seed = 7;
const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const pick = (a) => a[Math.floor(rnd() * a.length)];

function cpfValido(seq) {
  const base = String(123456700 + seq).padStart(9, "0").slice(-9);
  const calc = (s) => {
    const sum = [...s].reduce((acc, ch, idx) => acc + Number(ch) * (s.length + 1 - idx), 0);
    const rem = (sum * 10) % 11;
    return rem === 10 ? 0 : rem;
  };
  const d1 = calc(base);
  const d2 = calc(base + d1);
  return `${base.slice(0, 3)}.${base.slice(3, 6)}.${base.slice(6, 9)}-${d1}${d2}`;
}

function cnsValido(seq) {
  const prefix = `700${String(10000000 + seq).slice(-8)}00`;
  for (let d = 0; d < 100; d++) {
    const cand = prefix + String(d).padStart(2, "0");
    const sum = [...cand].reduce((s, ch, idx) => s + Number(ch) * (15 - idx), 0);
    if (sum % 11 === 0) return cand;
  }
  return "898001160663626";
}

const ins = (tabela, o) => {
  const k = Object.keys(o);
  db.prepare(`INSERT OR IGNORE INTO ${tabela} (${k.join(",")}) VALUES (${k.map(() => "?").join(",")})`).run(...k.map((x) => o[x]));
};
const agora = NOW.toISOString();
const SEMANA =
  '{"0":{"enabled":false,"start":"08:00","end":"12:00","lunchStart":"","lunchEnd":""},"1":{"enabled":true,"start":"07:00","end":"20:00","lunchStart":"12:00","lunchEnd":"13:00"},"2":{"enabled":true,"start":"07:00","end":"20:00","lunchStart":"12:00","lunchEnd":"13:00"},"3":{"enabled":true,"start":"07:00","end":"20:00","lunchStart":"12:00","lunchEnd":"13:00"},"4":{"enabled":true,"start":"07:00","end":"20:00","lunchStart":"12:00","lunchEnd":"13:00"},"5":{"enabled":true,"start":"07:00","end":"18:00","lunchStart":"12:00","lunchEnd":"13:00"},"6":{"enabled":true,"start":"08:00","end":"12:00","lunchStart":"","lunchEnd":""}}';

if (!jaTinhaFisio) {
  // ---------- 1. Profissões (CBO + CNS) dos profissionais que já existiam ----------
  [
    ["prof_helena", "2251-25", "geral", "CRM", "SP", cnsValido(1)],
    ["prof_rafael", "2251-20", "cardiologia", "CRM", "SP", cnsValido(2)],
    ["prof_camila", "2251-25", "geral", "CRM", "SP", cnsValido(3)],
    ["prof_bruno", "2232-24", "odontologia", "CRO", "PR", cnsValido(4)],
    ["prof_larissa", "2232-08", "odontologia", "CRO", "PR", cnsValido(5)],
  ].forEach(([pid, cbo, key, cons, uf, cns]) => {
    db.prepare("UPDATE professionals SET cbo_code = ?, specialty_key = ?, council = ?, council_uf = ?, cns = ? WHERE id = ?").run(cbo, key, cons, uf, cns, pid);
  });

  // ---------- 2. Clínica de fisioterapia ----------
  const base = db.prepare("SELECT * FROM clinics WHERE id = 'cli_odontoprime'").get();
  const fisio = {
    ...base,
    id: "cli_fisio",
    slug: "fisio-equilibrio",
    name: "Fisio Equilíbrio · Reabilitação & Pilates",
    specialty: "Fisioterapia Ortopédica, Esportiva & Pilates Clínico",
    tagline: "Dor tratada com plano, medida a cada sessão e alta combinada desde o primeiro dia.",
    hero_headline: "Volte a se mexer sem dor, com um plano de sessões que você acompanha no celular.",
    hero_subheadline:
      "Agende sua avaliação pelo site, pague o sinal no Pix e veja a evolução da sua dor e da sua amplitude de movimento sessão a sessão.",
    palette: "petroleo",
    primary_color: "#0369a1",
    phone: "(31) 3347-2290",
    whatsapp: "5531997410220",
    email: "contato@fisioequilibrio.com.br",
    address: "Rua Pernambuco, 1150 · Sala 12 · Savassi",
    city: "Belo Horizonte",
    state: "MG",
    maps_url: "https://maps.google.com/?q=Rua+Pernambuco+1150+Belo+Horizonte",
    google_rating: 4.9,
    google_reviews_count: 187,
    pix_key: "31997410220",
    pix_key_type: "phone",
    pix_merchant_name: "FISIO EQUILIBRIO",
    pix_merchant_city: "BELO HORIZONTE",
    deposit_policy: "O sinal reserva sua vaga e é abatido na primeira sessão. Reagendamento livre até 6h antes pelo link.",
    deposit_required: 1,
    avg_ticket_cents: 15000,
    opening_hours_json: SEMANA,
    opening_hours_label: "Segunda a sexta, 7h às 20h · Sábado, 8h às 12h",
    hero_image: "/clinica/medico-1.webp",
    gallery_json: JSON.stringify([
      { url: "/clinica/06.webp", caption: "Sala de atendimento individual" },
      { url: "/clinica/p39192339.webp", caption: "Avaliação com medição de movimento" },
      { url: "/clinica/p13060576.webp", caption: "Plano de sessões entregue por escrito" },
    ]),
    testimonials_json: JSON.stringify([
      {
        author: "Marcelo Tavares",
        role: "Pós-operatório de joelho · Google",
        rating: 5,
        text: "Voltei a correr em 5 meses. Em toda sessão eles mediam o movimento do joelho e me mostravam o quanto eu tinha evoluído.",
      },
      {
        author: "Renata Quintão",
        role: "Dor lombar · Google",
        rating: 5,
        text: "Eu vivia com dor nas costas por causa do trabalho. Em 8 sessões a dor foi de 8 para 2 e ainda me ensinaram os exercícios para fazer em casa.",
      },
    ]),
    faqs_json: JSON.stringify([
      {
        q: "Quantas sessões vou precisar?",
        a: "Na avaliação a gente mede sua dor e seu movimento e combina o número de sessões com você. O pacote mais comum é de 10 sessões, com reavaliação na quinta.",
      },
      {
        q: "Atendem por reembolso do plano?",
        a: "Sim. Entregamos o recibo da sessão com o CREFITO da profissional para pedir reembolso ao seu plano.",
      },
    ]),
    tv_notice: "Fisio Equilíbrio · Traga roupa confortável. Estacionamento conveniado na Rua Pernambuco, 1200.",
    is_demo: 0,
    created_at: agora,
    updated_at: agora,
    escuta_inicial: 0,
    onboarding_done_at: agora,
    tv_token: crypto.randomBytes(12).toString("base64url"),
    cnes: "2748192",
    cnpj: "31482910000154",
  };
  ins("clinics", fisio);

  const profs = [
    ["prof_fisio_ana", "cli_fisio", "Dra. Ana Beatriz Costa", "Fisioterapia Ortopédica & Esportiva", "CREFITO-4 112.384-F", "Mestre em reabilitação esportiva, 12 anos de experiência com pós-operatório de joelho e ombro.", "/clinica/medico-1.webp", "Sala 1", "223655", "CREFITO", "MG", cnsValido(6)],
    ["prof_fisio_tiago", "cli_fisio", "Dr. Tiago Menezes", "Fisioterapia da Coluna & Pilates Clínico", "CREFITO-4 098.771-F", "Especialista em dor lombar e cervical, instrutor de Pilates clínico e RPG.", "/clinica/medico-2.webp", "Sala 2", "223605", "CREFITO", "MG", cnsValido(7)],
  ];
  for (const [i, c, n, r, reg, bio, av, sala, cbo, cons, uf, cns] of profs) {
    ins("professionals", {
      id: i, clinic_id: c, name: n, role: r, registry: reg, bio, avatar_url: av, room_name: sala,
      commission_pct: 45, slot_interval_min: 30, schedule_json: SEMANA, active: 1, created_at: agora,
      specialty_key: "fisioterapia", cbo_code: `${cbo.slice(0, 4)}-${cbo.slice(4)}`, council: cons,
      council_uf: uf, council_number: reg.replace(/\D/g, "").slice(1), cns,
    });
  }

  const svcs = [
    ["srv_fisio_avaliacao", "Avaliação Fisioterapêutica Completa", "Diagnóstico", "Anamnese, medição da dor e do movimento e plano de sessões entregue por escrito.", 60, 18000, 5000, 1, "0301010048", "CONSULTA DE PROFISSIONAIS DE NIVEL SUPERIOR NA ATENCAO ESPEC"],
    ["srv_fisio_sessao", "Sessão de Fisioterapia Ortopédica", "Reabilitação", "Terapia manual, exercícios e recursos como TENS e ultrassom, com reavaliação a cada 5 sessões.", 50, 14000, 3000, 1, "0302050027", "ATENDIMENTO FISIOTERAPEUTICO NAS ALTERACOES MOTORAS"],
    ["srv_fisio_pilates", "Pilates Clínico (aula individual)", "Pilates", "Aula individual com fisioterapeuta, focada no seu quadro de dor ou na prevenção de lesão.", 50, 12000, 3000, 1, "", ""],
    ["srv_fisio_rpg", "RPG · Reeducação Postural Global", "Coluna", "Alongamento global com posturas guiadas para coluna, ombros e quadril.", 50, 16000, 4000, 0, "0302050027", "ATENDIMENTO FISIOTERAPEUTICO NAS ALTERACOES MOTORAS"],
    ["srv_fisio_esportiva", "Fisioterapia Esportiva e Retorno ao Esporte", "Reabilitação", "Protocolo de volta ao treino com testes de força e saltos.", 60, 17000, 4000, 0, "0302050019", "ATENDIMENTO FISIOTERAPEUTICO EM PACIENTES NO PRE E POS-OPERA"],
  ];
  svcs.forEach(([i, n, cat, desc, dur, preco, sinal, dest, sigCode, sigName], k) =>
    ins("services", {
      id: i, clinic_id: "cli_fisio", name: n, category: cat, description: desc, duration_min: dur,
      price_cents: preco, deposit_cents: sinal, return_cycle_days: 7, featured: dest, active: 1,
      sort_order: k + 1, created_at: agora, sigtap_code: sigCode, sigtap_name: sigName,
    }),
  );

  // ---------- 3. Pacientes ----------
  let patSeq = 10;
  const pac = (clinic, pid, nome, nasc, queixa, estagio, valor, origem, ultima = -10, criado = -60, sexo = "") => {
    patSeq += 1;
    const isBh = clinic === "cli_fisio";
    const addr = isBh
      ? { cep: "30130151", street: "Rua Pernambuco", number: String(100 + patSeq), neighborhood: "Savassi", city: "Belo Horizonte", state: "MG", ibge: "310620", cityIbge: "310620" }
      : { cep: "80420090", street: "Av. do Batel", number: String(200 + patSeq), neighborhood: "Batel", city: "Curitiba", state: "PR", ibge: "410690", cityIbge: "410690" };
    ins("patients", {
      id: pid, clinic_id: clinic, name: nome,
      phone: `55${isBh ? 31 : 41}99${String(Math.floor(rnd() * 8999999) + 1000000).slice(0, 7)}`,
      email: `${nome.split(" ")[0].toLowerCase().normalize("NFD").replace(/[^a-z]/g, "")}.demo@email.com`,
      cpf: cpfValido(patSeq), cns: cnsValido(100 + patSeq), birth_date: nasc,
      stage: estagio, estimated_value_cents: valor, source: origem, utm_source: origem, utm_campaign: "",
      allergies: "Nenhuma conhecida", medications: "Nenhum", blood_type: pick(["O+", "A+", "B+", "AB+", "O-"]),
      chief_complaint: queixa, triage_json: "{}", tags_json: "[]",
      stage_history_json: JSON.stringify([{ stage: estagio, at: sp(dias(criado)), note: "Cadastro inicial no funil" }]),
      last_visit_at: sp(dias(ultima)), created_at: sp(dias(criado)), updated_at: agora,
      nationality: "010", race_color: pick(["01", "03"]), address_json: JSON.stringify(addr), emergency_contact_json: "{}", sex: sexo,
    });
  };
  const F = [
    ["pat_fi_01", "Marcelo Tavares", "1988-04-12", "Pós-operatório de reconstrução do LCA (joelho direito)", "em_tratamento", 210000, "google", -2, -75, "M"],
    ["pat_fi_02", "Renata Quintão", "1985-09-03", "Dor lombar com irradiação para a perna", "em_tratamento", 150000, "instagram", -1, -50, "F"],
    ["pat_fi_03", "Paulo Henrique Lacerda", "1974-01-27", "Dor no ombro direito ao levantar o braço", "em_tratamento", 168000, "google", -3, -40, "M"],
    ["pat_fi_04", "Juliana Prado", "1992-06-18", "Dor no pescoço e cabeça por trabalho no computador", "em_tratamento", 140000, "indicacao", -2, -35, "F"],
    ["pat_fi_05", "Sérgio Matos", "1969-11-09", "Dor no calcanhar ao acordar (fascite plantar)", "em_tratamento", 126000, "google", -4, -28, "M"],
    ["pat_fi_06", "Beatriz Nascimento", "2001-02-22", "Entorse de tornozelo no futebol, quer voltar a jogar", "agendado", 120000, "instagram", -8, -12, "F"],
    ["pat_fi_07", "Antônio Carlos Veiga", "1958-07-30", "Dor no joelho com artrose, dificuldade para subir escada", "avaliado", 180000, "google", -6, -9, "M"],
    ["pat_fi_08", "Larissa Duarte", "1996-12-05", "Dor nas costas na gestação (28 semanas)", "agendado", 110000, "indicacao", -5, -7, "F"],
    ["pat_fi_09", "Fernando Alvarenga", "1980-03-14", "Hérnia de disco lombar, orientação de exercícios", "retorno_vip", 195000, "google", -45, -160, "M"],
    ["pat_fi_10", "Carolina Esteves", "1990-08-21", "Quer começar Pilates clínico para a coluna", "lead_site", 90000, "site", 0, -1, "F"],
    ["pat_fi_11", "Rogério Bastos", "1977-05-06", "Tendinite no cotovelo (cotovelo de tenista)", "confirmado", 112000, "google", -14, -20, "M"],
    ["pat_fi_12", "Helena Magalhães", "1964-10-17", "Reabilitação após prótese de quadril", "em_tratamento", 230000, "indicacao", -2, -55, "F"],
  ];
  F.forEach(([i, n, nasc, q, est, v, o, ult, cri, sx]) => pac("cli_fisio", i, n, nasc, q, est, v, o, ult, cri, sx));

  const O = [
    ["pat_od_07", "Rafael Moura", "1987-02-14", "Dor ao mastigar no lado esquerdo (suspeita de cárie profunda)", "em_tratamento", 85000, "google", -3, -30, "M"],
    ["pat_od_08", "Isabela Wanderley", "1994-07-08", "Clareamento e limpeza antes do casamento", "agendado", 138000, "instagram", -20, -10, "F"],
    ["pat_od_09", "Henrique Tosin", "1979-12-01", "Implante no lugar do dente 36 (perdido há 2 anos)", "avaliado", 520000, "google", -4, -14, "M"],
    ["pat_od_10", "Camila Sperandio", "1999-05-25", "Aparelho invisível, quer saber valor e tempo", "lead_site", 0, "site", 0, -2, "F"],
    ["pat_od_11", "Eduardo Lima", "1966-09-19", "Prótese sobre implantes, manutenção semestral", "retorno_vip", 39000, "indicacao", -150, -400, "M"],
    ["pat_od_12", "Fabiana Rocha", "1983-04-30", "Gengiva sangrando ao escovar", "em_tratamento", 72000, "google", -6, -21, "F"],
    ["pat_od_13", "Thiago Brandão", "2010-01-12", "Troca de dentes e restauração (criança, 15 anos)", "confirmado", 45000, "indicacao", -90, -5, "M"],
    ["pat_od_14", "Mônica Pereira", "1972-06-03", "Canal no dente 46, com dor", "em_tratamento", 110000, "google", -1, -4, "F"],
  ];
  O.forEach(([i, n, nasc, q, est, v, o, ult, cri, sx]) => pac("cli_odontoprime", i, n, nasc, q, est, v, o, ult, cri, sx));

  // ---------- 4. Atendimentos ----------
  const sv = (cid) => Object.fromEntries(db.prepare("SELECT * FROM services WHERE clinic_id = ?").all(cid).map((s) => [s.id, s]));
  function atende(clinic, pat, prof, svcRow, inicio, status, queixa = "", sala = "") {
    const fim = new Date(inicio.getTime() + svcRow.duration_min * 60000);
    const feito = status === "completed";
    const fila = status === "waiting" || status === "called" || feito;
    const pago = svcRow.deposit_cents > 0 && status !== "scheduled";
    ins("appointments", {
      id: id("apt_dm"), clinic_id: clinic, patient_id: pat, professional_id: prof, service_id: svcRow.id,
      kind: "consultation", title: svcRow.name, starts_at: sp(inicio), ends_at: sp(fim), duration_min: svcRow.duration_min, status,
      price_cents: svcRow.price_cents, deposit_cents: svcRow.deposit_cents,
      deposit_status: pago ? "paid" : svcRow.deposit_cents > 0 ? "pending" : "waived",
      deposit_paid_at: pago ? new Date(inicio.getTime() - 86400000).toISOString() : null,
      confirm_token: crypto.randomBytes(9).toString("base64url"), triage_token: crypto.randomBytes(9).toString("base64url"),
      confirmed_at: status === "scheduled" ? null : new Date(inicio.getTime() - 86400000).toISOString(),
      checked_in_at: fila ? new Date(inicio.getTime() - 8 * 60000).toISOString() : null,
      called_at: status === "called" || feito ? inicio.toISOString() : null, called_room: status === "called" || feito ? sala : "",
      started_at: feito ? inicio.toISOString() : null, finished_at: feito ? fim.toISOString() : null,
      chief_complaint: queixa, channel: "site", created_at: agora, updated_at: agora, escuta_json: "{}", desfecho_json: "{}", risk: "",
    });
  }
  const sF = sv("cli_fisio"), sO = sv("cli_odontoprime");
  [
    [-170, "prof_fisio_ana", "pat_fi_01", "srv_fisio_sessao", "completed", "Sessão 9 de 12 do pós-operatório de LCA", "Sala 1"],
    [-110, "prof_fisio_ana", "pat_fi_12", "srv_fisio_sessao", "completed", "Reabilitação do quadril", "Sala 1"],
    [-25, "prof_fisio_ana", "pat_fi_03", "srv_fisio_sessao", "called", "Ombro direito", "Sala 1"],
    [-12, "prof_fisio_ana", "pat_fi_05", "srv_fisio_sessao", "waiting", "Calcanhar", "Sala 1"],
    [40, "prof_fisio_ana", "pat_fi_06", "srv_fisio_avaliacao", "confirmed", "", "Sala 1"],
    [110, "prof_fisio_ana", "pat_fi_11", "srv_fisio_avaliacao", "scheduled", "", "Sala 1"],
    [-140, "prof_fisio_tiago", "pat_fi_02", "srv_fisio_rpg", "completed", "Dor lombar, sessão 6", "Sala 2"],
    [-30, "prof_fisio_tiago", "pat_fi_04", "srv_fisio_pilates", "called", "Cervical", "Sala 2"],
    [-8, "prof_fisio_tiago", "pat_fi_08", "srv_fisio_avaliacao", "waiting", "Dor lombar na gestação", "Sala 2"],
    [55, "prof_fisio_tiago", "pat_fi_07", "srv_fisio_sessao", "confirmed", "", "Sala 2"],
    [130, "prof_fisio_tiago", "pat_fi_10", "srv_fisio_avaliacao", "scheduled", "", "Sala 2"],
  ].forEach(([m, pr, pa, s, st, q, sala]) => atende("cli_fisio", pa, pr, sF[s], min(m), st, q, sala));
  [
    [-150, "prof_bruno", "pat_od_01", "srv_odonto_implante", "completed", "Revisão do implante guiado", "Sala Clínica 01"],
    [-60, "prof_bruno", "pat_od_14", "srv_odonto_avaliacao", "completed", "Dor forte no dente 46", "Sala Clínica 01"],
    [-18, "prof_bruno", "pat_od_09", "srv_odonto_avaliacao", "waiting", "Implante no 36", "Sala Clínica 01"],
    [50, "prof_bruno", "pat_od_07", "srv_odonto_avaliacao", "confirmed", "", "Sala Clínica 01"],
    [125, "prof_bruno", "pat_od_11", "srv_odonto_implante", "scheduled", "", "Sala Clínica 01"],
    [-100, "prof_larissa", "pat_od_03", "srv_odonto_clareamento", "completed", "Sessão de clareamento a laser", "Sala Clínica 02"],
    [-22, "prof_larissa", "pat_od_08", "srv_odonto_profilaxia", "called", "Limpeza antes do clareamento", "Sala Clínica 02"],
    [-6, "prof_larissa", "pat_od_12", "srv_odonto_profilaxia", "waiting", "Gengiva sangrando", "Sala Clínica 02"],
    [70, "prof_larissa", "pat_od_02", "srv_odonto_lentes", "confirmed", "", "Sala Clínica 02"],
    [150, "prof_larissa", "pat_od_13", "srv_odonto_profilaxia", "scheduled", "", "Sala Clínica 02"],
  ].forEach(([m, pr, pa, s, st, q, sala]) => atende("cli_odontoprime", pa, pr, sO[s], min(m), st, q, sala));

  for (let d = 1; d <= 6; d++) {
    for (const [clinic, ps, ss, prs] of [
      ["cli_fisio", ["pat_fi_01", "pat_fi_02", "pat_fi_03", "pat_fi_04", "pat_fi_05", "pat_fi_12"], sF, ["prof_fisio_ana", "prof_fisio_tiago"]],
      ["cli_odontoprime", ["pat_od_01", "pat_od_07", "pat_od_12", "pat_od_14", "pat_od_09", "pat_od_08"], sO, ["prof_bruno", "prof_larissa"]],
    ]) {
      if (dias(d).getUTCDay() === 0) continue;
      const ids = Object.keys(ss);
      ps.slice(0, 3 + (d % 3)).forEach((pa, k) =>
        atende(clinic, pa, prs[k % 2], ss[ids[1 + (k % 3)] || ids[0]], dias(d, 8 + k * 2, k % 2 ? 30 : 0), d === 1 ? "confirmed" : "scheduled"),
      );
    }
  }

  // ---------- 5. Prontuário: evolução por especialidade ----------
  const nota = (clinic, pid, prof, autor, tipo, dia, titulo, S, Ob, A, P, esp, dados, cid = ["", ""], sigtap = ["", ""]) =>
    ins("clinical_notes", {
      id: id("note_dm"), clinic_id: clinic, patient_id: pid, professional_id: prof, author_name: autor,
      note_type: tipo, title: titulo, subjective: S, objective: Ob, assessment: A, plan: P, content: "",
      cid_code: cid[0], cid_label: cid[1], sigtap_code: sigtap[0], sigtap_label: sigtap[1],
      prescription_json: "[]", created_at: sp(dias(dia, 10)), body_marks_json: "[]",
      specialty_key: esp, specialty_data_json: JSON.stringify(dados), status: "finalized",
      finalized_at: sp(dias(dia, 10)), encounter_at: sp(dias(dia, 10)), encounter_modality: "presencial",
    });

  const CASOS = [
    { p: "pat_fi_01", prof: "prof_fisio_ana", n: "Dra. Ana Beatriz Costa", cid: ["S835", "Entorse do ligamento cruzado do joelho"], art: ["Joelho", "Flexão", "D", [70, 85, 98, 110, 120, 128], "0–140°"], ext: ["Joelho", "Extensão", "D", [-12, -8, -5, -3, -1, 0], "0°"], dor: [7, 6, 5, 4, 3, 2], forca: ["Quadríceps", "D", [3, 3, 4, 4, 4, 4]], teste: ["Lachman", "Negativo", "D"], total: 12, obj: "Flexão de 130° e corrida leve em 8 semanas", cond: ["Cinesioterapia", "Treino Proprioceptivo", "Crioterapia"], dia0: -63 },
    { p: "pat_fi_02", prof: "prof_fisio_tiago", n: "Dr. Tiago Menezes", cid: ["M545", "Dor lombar baixa"], sigtap: ["0302050027", "ATENDIMENTO FISIOTERAPEUTICO NAS ALTERACOES MOTORAS"], art: ["Coluna Lombar", "Flexão", "Bilateral", [30, 38, 44, 50, 55, 58], "0–60°"], dor: [8, 7, 5, 4, 3, 2], forca: ["Core (abdominais)", "Bilateral", [3, 3, 3, 4, 4, 4]], teste: ["Lasègue", "Negativo", "D"], total: 10, obj: "Dor abaixo de 2 e volta ao trabalho sem pausa por dor", cond: ["Terapia Manual", "Pilates Clínico", "Eletroterapia / TENS"], dia0: -20 },
    { p: "pat_fi_03", prof: "prof_fisio_ana", n: "Dra. Ana Beatriz Costa", cid: ["M751", "Síndrome do manguito rotador"], sigtap: ["0302050027", "ATENDIMENTO FISIOTERAPEUTICO NAS ALTERACOES MOTORAS"], art: ["Ombro", "Abdução", "D", [95, 110, 125, 140, 150], "0–180°"], dor: [7, 6, 5, 4, 3], forca: ["Deltóide", "D", [3, 4, 4, 4, 5]], teste: ["Neer", "Positivo", "D"], total: 10, obj: "Abdução acima de 160° sem dor ao elevar o braço", cond: ["Cinesioterapia", "Ultrassom Terapêutico", "Liberação Miofascial"], dia0: -18 },
    { p: "pat_fi_04", prof: "prof_fisio_tiago", n: "Dr. Tiago Menezes", cid: ["M542", "Cervicalgia"], art: ["Coluna Cervical", "Rotação", "D", [52, 60, 66, 72], "0–80°"], dor: [6, 5, 3, 2], forca: ["Flexores do pescoço", "Bilateral", [3, 4, 4, 5]], teste: ["Spurling", "Negativo", "D"], total: 8, obj: "Rotação de 80° e fim das dores de cabeça por tensão", cond: ["Terapia Manual", "Liberação Miofascial", "Termoterapia"], dia0: -28 },
    { p: "pat_fi_05", prof: "prof_fisio_ana", n: "Dra. Ana Beatriz Costa", cid: ["M722", "Fascite plantar"], art: ["Tornozelo", "Dorsiflexão", "D", [8, 11, 14, 16], "0–20°"], dor: [8, 6, 5, 3], forca: ["Flexores plantares", "D", [4, 4, 4, 5]], teste: ["Windlass", "Positivo", "D"], total: 8, obj: "Caminhar de manhã sem dor no calcanhar", cond: ["Terapia Manual", "Laserterapia", "Bandagem / Kinesio"], dia0: -24 },
    { p: "pat_fi_12", prof: "prof_fisio_ana", n: "Dra. Ana Beatriz Costa", cid: ["Z966", "Presença de prótese articular ortopédica"], art: ["Quadril", "Flexão", "D", [60, 72, 85, 95, 102], "0–125°"], dor: [6, 5, 4, 3, 3], forca: ["Glúteo médio", "D", [2, 3, 3, 4, 4]], teste: ["FABER / Patrick", "Inconclusivo", "D"], total: 20, obj: "Caminhar sem apoio e subir 10 degraus", cond: ["Cinesioterapia", "Treino Proprioceptivo", "Crioterapia"], dia0: -49 },
  ];
  for (const c of CASOS) {
    const nSess = c.dor.length;
    for (let i = 0; i < nSess; i++) {
      const dado = {
        sessaoAtual: i + 1 + (c.p === "pat_fi_01" ? 3 : 0),
        totalSessoes: c.total,
        objetivoCurto: c.obj,
        evaDor: c.dor[i],
        goniometria: [
          { articulacao: c.art[0], movimento: c.art[1], lado: c.art[2], admGraus: String(c.art[3][i]), referencia: c.art[4] },
          ...(c.ext ? [{ articulacao: c.ext[0], movimento: c.ext[1], lado: c.ext[2], admGraus: String(c.ext[3][i]), referencia: c.ext[4] }] : []),
        ],
        forcaMrc: [{ grupo: c.forca[0], lado: c.forca[1], grau: c.forca[2][i] }],
        testesEspeciais: [{ nome: c.teste[0], resultado: i < 2 ? (c.teste[1] === "Negativo" ? "Positivo" : c.teste[1]) : c.teste[1], lado: c.teste[2] }],
        condutas: c.cond,
      };
      const dia = c.dia0 + i * Math.max(3, Math.floor(-c.dia0 / (nSess + 0.5)));
      if (dia > -1) continue;
      nota(
        "cli_fisio", c.p, c.prof, c.n, "evolution", dia,
        `Evolução de fisioterapia · sessão ${dado.sessaoAtual}`,
        i === 0 ? "Paciente relata dor limitante nas atividades do dia a dia e sono interrompido." : `Relata melhora de ${c.dor[0] - c.dor[i]} pontos na dor desde a avaliação.`,
        `EVA ${c.dor[i]}/10. ${c.art[0]} ${c.art[1].toLowerCase()} ${c.art[3][i]}° (referência ${c.art[4]}). Força ${c.forca[2][i]}/5.`,
        i < 2 ? "Quadro ainda agudo, resposta inicial boa ao tratamento." : "Evolução favorável, dentro do esperado para o plano.",
        i === nSess - 1 ? `Manter ${c.cond.join(", ").toLowerCase()} e reavaliar na próxima sessão.` : `Seguir plano de ${c.total} sessões com progressão de carga.`,
        "fisioterapia", dado, c.cid, c.sigtap || ["", ""],
      );
    }
  }

  const dente = (status, faces = [], procedure = "", priceReais = "") => ({ status, faces, procedure, priceReais });
  const OD = [
    ["pat_od_01", "prof_bruno", "Dr. Bruno Alencar", -10, { 36: dente("implante", ["O"], "Implante guiado + coroa", "4800"), 46: dente("implante", ["O"], "Implante guiado + coroa", "4800"), 18: dente("ausente"), 28: dente("ausente"), 16: dente("restaurado", ["O", "M"]) }, ["K081", "Perda de dentes"], ["0414020421", "IMPLANTE DENTARIO OSTEOINTEGRADO"]],
    ["pat_od_02", "prof_larissa", "Dra. Larissa Mendes", -5, { 11: dente("restaurado", ["V"], "Faceta em resina para lente", "3200"), 12: dente("higido"), 21: dente("restaurado", ["V"]), 22: dente("carie", ["M"], "Restauração", "380") }, ["K021", "Cárie da dentina"], ["0307040186", "ESCANEAMENTO INTRAORAL"]],
    ["pat_od_09", "prof_bruno", "Dr. Bruno Alencar", -4, { 36: dente("ausente", [], "Implante unitário", "5200"), 37: dente("restaurado", ["O"]), 35: dente("higido"), 46: dente("canal", ["O"], "Tratamento de canal", "1100") }, ["K081", "Perda de dentes"], ["0307040194", "PLANEJAMENTO DE PROTESE DENTARIA E BUCOMAXILOFACIAL EM FLUXO"]],
    ["pat_od_14", "prof_bruno", "Dr. Bruno Alencar", -1, { 46: dente("canal", ["O", "D"], "Endodontia (3 canais)", "1100"), 47: dente("carie", ["O"], "Restauração", "420"), 26: dente("restaurado", ["O"]) }, ["K040", "Pulpite"], ["", ""]],
    ["pat_od_07", "prof_bruno", "Dr. Bruno Alencar", -3, { 36: dente("carie", ["O", "D"], "Restauração profunda", "480"), 37: dente("higido"), 38: dente("extracao", [], "Extração do siso", "650"), 48: dente("extracao", [], "Extração do siso", "650") }, ["K021", "Cárie da dentina"], ["", ""]],
    ["pat_od_12", "prof_larissa", "Dra. Larissa Mendes", -6, { 16: dente("restaurado", ["O"]), 26: dente("restaurado", ["O"]), 31: dente("higido"), 41: dente("higido") }, ["K051", "Gengivite crônica"], ["", ""]],
  ];
  for (const [p, pr, au, dia, teeth, cid, sig] of OD) {
    nota(
      "cli_odontoprime", p, pr, au, "evolution", dia, "Evolução odontológica · odontograma",
      "Paciente relata sensibilidade e deseja conhecer o plano de tratamento.",
      "Exame clínico e radiografia panorâmica conferidos; odontograma atualizado.",
      "Plano de tratamento definido, sem urgência além do que está marcado.",
      "Orçamento enviado pelo link. Retorno agendado.",
      "odontologia",
      { dentition: "permanente", teeth, anamnese: { sangramentoGengival: p === "pat_od_12", sensibilidade: p !== "pat_od_01", higiene: "Escova 2x/dia, fio dental ocasional" } },
      cid, sig,
    );
  }
  nota(
    "cli_helena", "pat_06", "prof_rafael", "Dr. Rafael Nogueira", "evolution", -4,
    "Evolução cardiológica · dispneia aos esforços",
    "Falta de ar ao subir dois lances de escada há 3 semanas, sem dor no peito.",
    "PA 132x84, FC 78, ausculta cardíaca sem sopros. ECG de repouso sem alterações agudas.",
    "Dispneia aos esforços a esclarecer; descartar causa cardíaca.",
    "Solicitado ecocardiograma e teste ergométrico. Retorno com exames em 15 dias.",
    "cardiologia", { paDir: "132x84", paEsq: "130x82", heartMarks: [], vascularMarks: [] },
    ["R060", "Dispneia"], ["0301010072", "CONSULTA MEDICA EM ATENCAO ESPECIALIZADA"],
  );

  // ---------- 6. Financeiro dos últimos meses ----------
  const NOMES_AVULSOS = ["Marcos Pereira", "Juliana Castro", "Ricardo Alves", "Patrícia Lemos", "Gustavo Ribeiro", "Camila Torres", "Eduardo Brandão", "Fernanda Lopes", "Rafael Dantas", "Aline Moreira", "Thiago Barros", "Renata Freitas", "Bruno Siqueira", "Vanessa Duarte", "Leandro Cunha", "Priscila Nunes"];
  function historico(clinic, prefixo, profIds, servicos, despesas, meses, volumeBase) {
    const insTx = db.prepare(`INSERT OR IGNORE INTO transactions (id, clinic_id, patient_id, professional_id, type, category, description, amount_cents, method, status, due_date, paid_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'paid', ?, ?, ?)`);
    const hoje = new Date(NOW.getTime() - 3 * 3600e3);
    for (let k = meses; k >= 0; k--) {
      const dt = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - k, 1));
      const yy = dt.getUTCFullYear(), mm = pad(dt.getUTCMonth() + 1);
      const ult = k === 0 ? Math.max(0, hoje.getUTCDate() - 1) : 28;
      if (ult < 1) continue;
      const quando = (dia, h) => `${yy}-${mm}-${pad(dia)}T${pad(h)}:${pad(Math.floor(rnd() * 60))}:00-03:00`;
      const vol = Math.round((volumeBase + (meses - k) * 4) * (ult / 28));
      for (let i = 0; i < vol; i++) {
        const [nome, preco] = pick(servicos);
        const nomeFicticio = pick(NOMES_AVULSOS);
        const at = quando(1 + Math.floor(rnd() * ult), 8 + Math.floor(rnd() * 10));
        insTx.run(`${prefixo}${yy}${mm}_${i}`, clinic, null, pick(profIds), "income", "consulta", `${nome} (${nomeFicticio})`, preco, pick(["pix", "pix", "pix", "cartao_credito", "cartao_debito", "dinheiro"]), at.slice(0, 10), at, at);
      }
      if (k === 0) continue;
      despesas.forEach(([cat, desc, valor, met, dia], j) => {
        const at = quando(dia, 9);
        insTx.run(`${prefixo}${yy}${mm}_d${j}`, clinic, null, null, "expense", cat, desc, valor, met, at.slice(0, 10), at, at);
      });
    }
  }
  historico(
    "cli_fisio", "tx_fi_", ["prof_fisio_ana", "prof_fisio_tiago"],
    [["Sessão de Fisioterapia Ortopédica", 14000], ["Pilates Clínico", 12000], ["RPG", 16000], ["Avaliação Fisioterapêutica", 18000], ["Fisioterapia Esportiva", 17000]],
    [["aluguel", "Aluguel · Sala 12 Savassi", 380000, "transferencia", 5], ["folha", "Recepção e auxiliar", 240000, "transferencia", 25], ["insumos", "Insumos, macas e eletroterapia", 45000, "pix", 12], ["software", "Sistemas e internet", 28000, "cartao_credito", 10], ["marketing", "Google Ads · Fisioterapia Savassi", 80000, "cartao_credito", 15]],
    5, 110,
  );
  historico(
    "cli_odontoprime", "tx_od2_", ["prof_bruno", "prof_larissa"],
    [["Avaliação Digital 3D", 25000], ["Profilaxia Premium", 36000], ["Clareamento a Laser", 98000], ["Manutenção de Implantes", 39000], ["Restauração", 42000], ["Tratamento de canal", 110000]],
    [["aluguel", "Aluguel · Batel", 520000, "transferencia", 5], ["folha", "Recepção e auxiliares", 360000, "transferencia", 25], ["insumos", "Materiais odontológicos", 150000, "pix", 12], ["laboratorio", "Laboratório de prótese", 130000, "transferencia", 18], ["marketing", "Google Ads · Implantes Batel", 110000, "cartao_credito", 15]],
    5, 38,
  );

  // ---------- 7. Orçamentos (CRM) ----------
  const orc = (clinic, pat, prof, tit, resumo, itens, final, st, tok) => {
    const total = itens.reduce((s, i) => s + i.unit_cents * i.qty, 0);
    ins("proposals", {
      id: id("prop_dm"), clinic_id: clinic, patient_id: pat, professional_id: prof, token: tok, title: tit,
      summary: resumo, items_json: JSON.stringify(itens), total_cents: total, discount_cents: total - final,
      final_cents: final, deposit_cents: Math.round(final * 0.1),
      installments_label: "Até 10x sem juros no cartão ou 5% de desconto à vista no Pix",
      guarantee_text: "", status: st, valid_until: spDia(dias(10)), sent_at: sp(dias(-3)),
      viewed_at: st !== "sent" ? sp(dias(-2)) : null, accepted_at: st === "accepted" ? sp(dias(-1)) : null,
      created_at: sp(dias(-3)), updated_at: agora,
    });
  };
  orc("cli_odontoprime", "pat_od_09", "prof_bruno", "Implante unitário no dente 36", "Cirurgia guiada, enxerto se necessário e coroa em porcelana.", [{ name: "Implante + cirurgia guiada", description: "", qty: 1, unit_cents: 320000 }, { name: "Coroa em porcelana sobre implante", description: "", qty: 1, unit_cents: 200000 }], 480000, "viewed", "prop_henrique_implante");
  orc("cli_odontoprime", "pat_od_14", "prof_bruno", "Canal + restauração do dente 46", "Tratamento de canal em 2 sessões e restauração definitiva.", [{ name: "Endodontia (3 canais)", description: "", qty: 1, unit_cents: 110000 }, { name: "Restauração definitiva", description: "", qty: 1, unit_cents: 42000 }], 140000, "accepted", "prop_monica_canal");
  orc("cli_fisio", "pat_fi_07", "prof_fisio_tiago", "Pacote de 10 sessões · joelho com artrose", "Avaliação, 10 sessões de fisioterapia e reavaliação na quinta sessão.", [{ name: "Avaliação fisioterapêutica", description: "", qty: 1, unit_cents: 18000 }, { name: "Sessão de fisioterapia ortopédica", description: "", qty: 10, unit_cents: 14000 }], 148000, "sent", "prop_antonio_joelho");
  orc("cli_fisio", "pat_fi_09", "prof_fisio_tiago", "Retorno: 6 sessões de Pilates clínico", "Manutenção da coluna depois da alta, com exercícios progressivos.", [{ name: "Pilates clínico (aula individual)", description: "", qty: 6, unit_cents: 12000 }], 66000, "viewed", "prop_fernando_pilates");
}

// ---------- 8. Vínculos SIGTAP, CNES, BPA e Contratos nas 3 clínicas ----------
const SIGTAP_SERVICOS = [
  ["srv_consulta_clinica", "0301010072", "CONSULTA MEDICA EM ATENCAO ESPECIALIZADA"],
  ["srv_checkup_executivo", "0211020036", "ELETROCARDIOGRAMA"],
  ["srv_protocolo_metabolico", "0301010072", "CONSULTA MEDICA EM ATENCAO ESPECIALIZADA"],
  ["srv_cardiologia", "0301010072", "CONSULTA MEDICA EM ATENCAO ESPECIALIZADA"],
  ["srv_retorno_exames", "0301010072", "CONSULTA MEDICA EM ATENCAO ESPECIALIZADA"],
  ["srv_odonto_avaliacao", "0307040186", "ESCANEAMENTO INTRAORAL"],
  ["srv_odonto_profilaxia", "0307030059", "RASPAGEM ALISAMENTO E POLIMENTO SUPRAGENGIVAIS (POR SEXTANTE"],
  ["srv_odonto_clareamento", "0307050017", "FOTOBIOMODULACAO A LASER DE BAIXA POTENCIA PARA O TRATAMENTO"],
  ["srv_odonto_lentes", "0307040194", "PLANEJAMENTO DE PROTESE DENTARIA E BUCOMAXILOFACIAL EM FLUXO"],
  ["srv_odonto_implante", "0414020421", "IMPLANTE DENTARIO OSTEOINTEGRADO"],
];
for (const [sid, code, name] of SIGTAP_SERVICOS) {
  db.prepare("UPDATE services SET sigtap_code = ?, sigtap_name = ? WHERE id = ? AND (sigtap_code IS NULL OR sigtap_code = '')").run(code, name, sid);
}

for (const [cid, cnes, cnpj, resp, sigla, dest] of [
  ["cli_helena", "2078415", "38492014000185", "CLINICA DRA HELENA VILAR", "CHV", "SECRETARIA MUNICIPAL DE SAUDE SP"],
  ["cli_odontoprime", "2641980", "29184720000162", "INSTITUTO ODONTOPRIME", "IOP", "SECRETARIA MUNICIPAL DE SAUDE CURITIBA"],
  ["cli_fisio", "2748192", "31482910000154", "FISIO EQUILIBRIO REABILITACAO", "FER", "SECRETARIA MUNICIPAL DE SAUDE BH"],
]) {
  db.prepare(`
    UPDATE clinics SET
      cnes = COALESCE(NULLIF(cnes, ''), ?),
      cnpj = COALESCE(NULLIF(cnpj, ''), ?),
      bpa_responsible_name = COALESCE(NULLIF(bpa_responsible_name, ''), ?),
      bpa_responsible_acronym = COALESCE(NULLIF(bpa_responsible_acronym, ''), ?),
      bpa_responsible_document = COALESCE(NULLIF(bpa_responsible_document, ''), ?),
      bpa_destination_name = COALESCE(NULLIF(bpa_destination_name, ''), ?),
      bpa_destination_indicator = COALESCE(NULLIF(bpa_destination_indicator, ''), 'M'),
      bpa_system_version = COALESCE(NULLIF(bpa_system_version, ''), 'PULSO10')
    WHERE id = ?
  `).run(cnes, cnpj, resp, sigla, cnpj, dest, cid);
}

// Regra de serviço/classificação exigida pela fisioterapia motora no BPA-I
db.prepare(`
  INSERT OR IGNORE INTO bpa_regras (clinic_id, sigtap_code, carater, servico, classificacao, quantidade, updated_at)
  VALUES ('cli_fisio', '0302050027', '01', '126', '005', '1', ?)
`).run(agora);

// Corrige dígitos verificadores de CPFs fictícios do seed base e completa dados demográficos para o BPA-I
const checkCpf = (raw) => {
  const s = String(raw || "").replace(/\D/g, "");
  if (s.length !== 11 || /^(\d)\1+$/.test(s)) return false;
  const calc = (len) => {
    const sum = [...s.slice(0, len)].reduce((a, c, i) => a + Number(c) * (len + 1 - i), 0);
    const r = (sum * 10) % 11;
    return r === 10 ? 0 : r;
  };
  return calc(9) === Number(s[9]) && calc(10) === Number(s[10]);
};
db.prepare("SELECT id, cpf FROM patients").all().forEach((row, idx) => {
  if (row.cpf && !checkCpf(row.cpf)) {
    db.prepare("UPDATE patients SET cpf = ? WHERE id = ?").run(cpfValido(400 + idx), row.id);
  }
});

db.prepare(`
  UPDATE patients SET
    cns = COALESCE(NULLIF(cns, ''), ?),
    sex = COALESCE(NULLIF(sex, ''), 'M'),
    race_color = COALESCE(NULLIF(race_color, ''), '01'),
    nationality = COALESCE(NULLIF(nationality, ''), '010'),
    address_json = CASE WHEN address_json IS NULL OR address_json = '{}' THEN ? ELSE address_json END
  WHERE id = 'pat_06'
`).run(cnsValido(301), JSON.stringify({ cep: "01414001", street: "Rua Oscar Freire", number: "1420", neighborhood: "Jardins", city: "Sao Paulo", state: "SP", ibge: "355030", cityIbge: "355030" }));

for (const [pid, seq, sex] of [["pat_od_01", 302, "M"], ["pat_od_02", 303, "F"]]) {
  db.prepare(`
    UPDATE patients SET
      cns = COALESCE(NULLIF(cns, ''), ?),
      sex = COALESCE(NULLIF(sex, ''), ?),
      race_color = COALESCE(NULLIF(race_color, ''), '01'),
      nationality = COALESCE(NULLIF(nationality, ''), '010'),
      address_json = CASE WHEN address_json IS NULL OR address_json = '{}' THEN ? ELSE address_json END
    WHERE id = ?
  `).run(cnsValido(seq), sex, JSON.stringify({ cep: "80420090", street: "Av. do Batel", number: "1550", neighborhood: "Batel", city: "Curitiba", state: "PR", ibge: "410690", cityIbge: "410690" }), pid);
}

if ((db.prepare("SELECT COUNT(*) AS c FROM contracts").get()?.c || 0) === 0) {
  const inicioMes = spDia(dias(-25));
  const fimAno = spDia(dias(340));
  const contratos = [
    {
      id: "ctr_fi_pac_01", clinic_id: "cli_fisio", number: "CT-2026-001", kind: "paciente",
      title: "Pacote 12 sessões · Pós-operatório LCA", patient_id: "pat_fi_01", client_name: "Marcelo Tavares",
      items_json: JSON.stringify([{ serviceId: "srv_fisio_sessao", name: "Sessão de Fisioterapia Ortopédica", qty: 12, unitCents: 13000 }]),
      total_cents: 156000, installments: 3, first_due_date: inicioMes, method: "cartao_credito",
      starts_on: spDia(dias(-60)), ends_on: spDia(dias(30)), status: "ativo",
    },
    {
      id: "ctr_fi_pac_02", clinic_id: "cli_fisio", number: "CT-2026-002", kind: "paciente",
      title: "Pacote 10 sessões · Reabilitação Lombar & RPG", patient_id: "pat_fi_02", client_name: "Renata Quintão",
      items_json: JSON.stringify([{ serviceId: "srv_fisio_rpg", name: "RPG · Reeducação Postural Global", qty: 10, unitCents: 14500 }]),
      total_cents: 145000, installments: 2, first_due_date: inicioMes, method: "pix",
      starts_on: spDia(dias(-35)), ends_on: spDia(dias(40)), status: "ativo",
    },
    {
      id: "ctr_fi_pref_01", clinic_id: "cli_fisio", number: "CV-2026-001", kind: "convenio",
      title: "Credenciamento Reabilitação Motora (2,5× SUS)", client_type: "prefeitura",
      client_name: "Secretaria Municipal de Saúde de Belo Horizonte", client_doc: "18715383000140",
      items_json: JSON.stringify([
        { serviceId: "srv_fisio_sessao", name: "Sessão de Fisioterapia Ortopédica", sigtapCode: "0302050027", unitCents: 1168 },
        { serviceId: "srv_fisio_avaliacao", name: "Avaliação Fisioterapêutica Completa", sigtapCode: "0301010048", unitCents: 1575 },
      ]),
      monthly_cap_cents: 1800000, billing_day: 10, starts_on: inicioMes, ends_on: fimAno, status: "ativo",
    },
    {
      id: "ctr_od_pac_01", clinic_id: "cli_odontoprime", number: "CT-2026-001", kind: "paciente",
      title: "Reabilitação Oral · Implantes Guiados 36 e 46", patient_id: "pat_od_01", client_name: "Gustavo Ferraz",
      items_json: JSON.stringify([{ serviceId: "srv_odonto_implante", name: "Implante Guiado + Coroa", qty: 2, unitCents: 480000 }]),
      total_cents: 960000, installments: 6, first_due_date: inicioMes, method: "pix",
      starts_on: spDia(dias(-40)), ends_on: spDia(dias(150)), status: "ativo",
    },
    {
      id: "ctr_od_pref_01", clinic_id: "cli_odontoprime", number: "CV-2026-001", kind: "convenio",
      title: "CEO Especialidades Odontológicas · Implante & Prótese", client_type: "prefeitura",
      client_name: "Secretaria Municipal da Saúde de Curitiba", client_doc: "76417005000186",
      items_json: JSON.stringify([
        { serviceId: "srv_odonto_implante", name: "Implante Dentário Osteointegrado", sigtapCode: "0414020421", unitCents: 52020 },
        { serviceId: "srv_odonto_avaliacao", name: "Avaliação Digital 3D + Scanner", sigtapCode: "0307040186", unitCents: 23876 },
        { serviceId: "srv_odonto_lentes", name: "Planejamento de Prótese em Fluxo Digital", sigtapCode: "0307040194", unitCents: 23877 },
      ]),
      monthly_cap_cents: 2500000, billing_day: 10, starts_on: inicioMes, ends_on: fimAno, status: "ativo",
    },
    {
      id: "ctr_he_pac_01", clinic_id: "cli_helena", number: "CT-2026-001", kind: "paciente",
      title: "Acompanhamento Cardiológico Semestral", patient_id: "pat_02", proposal_id: "prop_03", client_name: "Ricardo Peixoto",
      items_json: JSON.stringify([{ serviceId: "srv_cardiologia", name: "Consulta Cardiológica Preventiva", qty: 3, unitCents: 49000 }, { serviceId: "srv_protocolo_metabolico", name: "Protocolo Metabólico", qty: 2, unitCents: 46500 }]),
      total_cents: 240000, installments: 6, first_due_date: inicioMes, method: "cartao_credito",
      starts_on: spDia(dias(-12)), ends_on: spDia(dias(168)), status: "ativo",
    },
    {
      id: "ctr_he_pref_01", clinic_id: "cli_helena", number: "CV-2026-001", kind: "convenio",
      title: "Consórcio Intermunicipal · Consultas Especializadas & ECG", client_type: "prefeitura",
      client_name: "Secretaria Municipal da Saúde de São Paulo", client_doc: "46392130000118",
      items_json: JSON.stringify([
        { serviceId: "srv_cardiologia", name: "Consulta Cardiológica Preventiva", sigtapCode: "0301010072", unitCents: 2500 },
        { serviceId: "srv_checkup_executivo", name: "Eletrocardiograma", sigtapCode: "0211020036", unitCents: 1288 },
      ]),
      monthly_cap_cents: 2200000, billing_day: 15, starts_on: inicioMes, ends_on: fimAno, status: "ativo",
    },
  ];
  for (const c of contratos) {
    ins("contracts", {
      id: c.id, clinic_id: c.clinic_id, number: c.number, kind: c.kind, title: c.title,
      patient_id: c.patient_id || null, proposal_id: c.proposal_id || null,
      client_type: c.client_type || "", client_name: c.client_name || "", client_doc: c.client_doc || "",
      client_contact: "", client_email: "", client_phone: "", items_json: c.items_json,
      total_cents: c.total_cents || 0, installments: c.installments || 1, first_due_date: c.first_due_date || null,
      method: c.method || "pix", monthly_cap_cents: c.monthly_cap_cents || 0, billing_day: c.billing_day || 10,
      starts_on: c.starts_on, ends_on: c.ends_on, status: c.status, terms: "", notes: "",
      activated_at: agora, created_at: agora, updated_at: agora,
    });
  }
  const mapJson = JSON.stringify(mapeamentoPadrao());
  for (const [ctId, cid, dest, ibge] of [
    ["ctr_fi_pref_01", "cli_fisio", "SECRETARIA MUNICIPAL DE SAUDE BH", "310620"],
    ["ctr_od_pref_01", "cli_odontoprime", "SECRETARIA MUNICIPAL DE SAUDE CURITIBA", "410690"],
    ["ctr_he_pref_01", "cli_helena", "SECRETARIA MUNICIPAL DE SAUDE SP", "355030"],
  ]) {
    ins("bpa_contratos", { contract_id: ctId, clinic_id: cid, destino_nome: dest, destino_indicador: "M", municipio_ibge: ibge, mapeamento_json: mapJson, updated_at: agora });
  }
  db.prepare("UPDATE patients SET contract_id = 'ctr_fi_pref_01' WHERE id IN ('pat_fi_02', 'pat_fi_03')").run();
  db.prepare("UPDATE patients SET contract_id = 'ctr_he_pref_01' WHERE id = 'pat_06'").run();
  db.prepare("UPDATE patients SET contract_id = 'ctr_od_pref_01' WHERE id IN ('pat_od_01', 'pat_od_02', 'pat_od_09')").run();
  db.prepare("UPDATE appointments SET contract_id = 'ctr_fi_pac_01' WHERE clinic_id = 'cli_fisio' AND patient_id = 'pat_fi_01'").run();
  db.prepare("UPDATE appointments SET contract_id = 'ctr_fi_pref_01' WHERE clinic_id = 'cli_fisio' AND patient_id IN ('pat_fi_02', 'pat_fi_03')").run();
}

// ---------- 9. WhatsApp simulado conectado + Setores + Conversas de exemplo ----------
for (const cid of ["cli_helena", "cli_odontoprime", "cli_fisio"]) {
  db.prepare(`
    INSERT INTO wa_connections (clinic_id, provider, config_enc, webhook_token, updated_at)
    VALUES (?, 'demo', '', ?, ?)
    ON CONFLICT(clinic_id) DO UPDATE SET provider = 'demo', updated_at = excluded.updated_at
  `).run(cid, `pwh_${crypto.randomBytes(16).toString("hex")}`, agora);

  const setores = [
    [`dep_${cid}_rec`, "Recepção & Agendamento", "azul", 1],
    [`dep_${cid}_fin`, "Financeiro & Orçamentos", "menta", 2],
    [`dep_${cid}_pos`, "Pós-consulta", "coral", 3],
  ];
  for (const [did, nome, cor, ord] of setores) {
    ins("wa_departments", { id: did, clinic_id: cid, name: nome, color: cor, sort_order: ord, created_at: agora });
  }
  ins("wa_ai_agents", {
    id: `agt_${cid}_rec`,
    clinic_id: cid,
    name: "Assistente de Agendamento",
    instructions: "Atende novos pacientes com cordialidade, informa horários livres, explica o sinal via Pix abatido na consulta e transfere dúvidas clínicas para o pós-consulta.",
    department_id: `dep_${cid}_rec`,
    active: 1,
    created_at: agora,
    model: "",
  });
}

if ((db.prepare("SELECT COUNT(*) AS c FROM wa_contacts").get()?.c || 0) === 0) {
  const addConv = (clinic, patId, depId, unread, needsHuman, msgs) => {
    const p = db.prepare("SELECT name, phone FROM patients WHERE id = ?").get(patId);
    if (!p) return;
    const cid = id("wac_dm");
    const lastMsg = msgs[msgs.length - 1];
    const lastAt = new Date(NOW.getTime() + lastMsg[0] * 60000).toISOString();
    ins("wa_contacts", {
      id: cid, clinic_id: clinic, phone: p.phone, name: p.name, jid: `${p.phone}@s.whatsapp.net`,
      patient_id: patId, unread_count: unread, last_message_at: lastAt, last_preview: lastMsg[3].slice(0, 140),
      needs_human: needsHuman ? 1 : 0, department_id: depId, conv_status: "open", created_at: new Date(NOW.getTime() - 3600e3).toISOString(),
    });
    for (const [offMin, dir, author, body, ai] of msgs) {
      ins("wa_messages", {
        id: id("wam_dm"), clinic_id: clinic, contact_id: cid, direction: dir, author, body,
        meta_json: JSON.stringify(ai ? { ai: true } : {}), wa_id: null,
        status: dir === "in" ? "received" : "sent", error: null,
        created_at: new Date(NOW.getTime() + offMin * 60000).toISOString(),
      });
    }
  };

  // Fisioterapia
  addConv("cli_fisio", "pat_fi_07", "dep_cli_fisio_fin", 1, false, [
    [-95, "out", "Dra. Ana Beatriz Costa", "Oi, Sr. Antônio! Segue o plano de 10 sessões para o joelho que combinamos na avaliação. Qualquer dúvida estou por aqui.", false],
    [-14, "in", "", "Bom dia! Vi o orçamento no celular. Consigo parcelar as 10 sessões no cartão sem juros e já começar quinta às 9h?", false],
  ]);
  addConv("cli_fisio", "pat_fi_10", "dep_cli_fisio_rec", 0, false, [
    [-48, "in", "", "Olá, gostaria de saber como funciona o Pilates clínico individual para dor lombar.", false],
    [-47, "out", "IA", "Oi, Carolina! Na Fisio Equilíbrio as aulas são individuais com fisioterapeuta (Dr. Tiago Menezes). Primeiro fazemos uma avaliação de 60 min para medir sua coluna e montar o plano. Tenho vaga amanhã às 10h ou 16h. Qual prefere?", true],
    [-42, "in", "", "Às 16h fica ótimo!", false],
    [-41, "out", "IA", "Perfeito! Reservei seu pré-horário e te enviei o link com o sinal via Pix (abatido integralmente na avaliação).", true],
  ]);
  addConv("cli_fisio", "pat_fi_01", "dep_cli_fisio_pos", 1, true, [
    [-22, "in", "", "Dra. Ana, fiz o treino de fortalecimento ontem e hoje o joelho amanheceu um pouquinho inchado, coloco gelo 20 min?", false],
    [-21, "out", "IA", "Já avisei a equipe do pós-consulta para a Dra. Ana te orientar agora mesmo.", true],
  ]);

  // Odontologia
  addConv("cli_odontoprime", "pat_od_09", "dep_cli_odontoprime_fin", 1, false, [
    [-120, "out", "Dr. Bruno Alencar", "Henrique, te enviei a proposta do implante guiado do dente 36 com o planejamento 3D.", false],
    [-18, "in", "", "Oi Dr. Bruno! Abri o orçamento aqui. Se eu pagar a entrada no Pix hoje, já conseguimos agendar a cirurgia para a próxima semana?", false],
  ]);
  addConv("cli_odontoprime", "pat_od_10", "dep_cli_odontoprime_rec", 0, false, [
    [-55, "in", "", "Boa tarde! Vocês trabalham com alinhador invisível? Queria saber valor médio.", false],
    [-54, "out", "IA", "Oi, Camila! Trabalhamos sim, com escaneamento 3D na primeira consulta para você já ver a simulação do sorriso antes de começar. Temos horário amanhã às 11h ou 15h30 com a Dra. Larissa. Quer deixar reservado?", true],
  ]);
  addConv("cli_odontoprime", "pat_od_14", "dep_cli_odontoprime_pos", 1, true, [
    [-9, "in", "", "Boa tarde, a anestesia do canal está passando e começou a latejar um pouco, posso tomar o analgésico da receita?", false],
    [-8, "out", "IA", "Sinto muito pelo incômodo, Mônica. Já chamei a equipe clínica do Dr. Bruno para te responder aqui agora.", true],
  ]);

  // Clínica Médica
  addConv("cli_helena", "pat_03", "dep_cli_helena_fin", 1, false, [
    [-110, "out", "Dra. Helena Vilar", "Beatriz, enviei seu Programa Metabólico de 90 dias com as 3 consultas e bioimpedâncias inclusas.", false],
    [-16, "in", "", "Oi Dra. Helena! Vi a proposta agora. Vocês emitem recibo separado das consultas para eu pedir reembolso no Bradesco Saúde?", false],
  ]);
  addConv("cli_helena", "pat_10", "dep_cli_helena_rec", 0, false, [
    [-65, "in", "", "Olá, queria agendar um check-up executivo para esta semana.", false],
    [-64, "out", "IA", "Olá! Na Clínica Dra. Helena Vilar o Check-up Executivo inclui consulta completa, ECG e bioimpedância. Tenho horário quinta às 9h30 ou sexta às 14h. Qual fica melhor?", true],
  ]);
  addConv("cli_helena", "pat_06", "dep_cli_helena_pos", 1, true, [
    [-11, "in", "", "Dr. Rafael, o laboratório já liberou o resultado do ecocardiograma, posso anexar o PDF por aqui?", false],
    [-10, "out", "IA", "Já avisei a equipe do pós-consulta do Dr. Rafael para receber seu exame por aqui.", true],
  ]);
}

// ---------- 10. Acesso de demonstração por nicho ----------
const senha = process.env.PULSO_DEMO_PASSWORD;
if (!senha) {
  console.log("pulso: sem PULSO_DEMO_PASSWORD, acessos por nicho não criados");
} else {
  const h = hashPassword(senha);
  for (const [uid, nome, email, clinica, prof] of [
    ["usr_nicho_medico", "Dra. Helena Vilar", "clinica@demo.pulso.clinic", "cli_helena", "prof_helena"],
    ["usr_nicho_odonto", "Dr. Bruno Alencar", "odonto@demo.pulso.clinic", "cli_odontoprime", "prof_bruno"],
    ["usr_nicho_fisio", "Dra. Ana Beatriz Costa", "fisio@demo.pulso.clinic", "cli_fisio", "prof_fisio_ana"],
  ]) {
    db.prepare(`
      INSERT INTO users (id, name, email, password_hash, role, default_clinic_id, active, created_at, avatar_url)
      VALUES (?, ?, ?, ?, 'owner', ?, 1, ?, '')
      ON CONFLICT(email) DO UPDATE SET password_hash = excluded.password_hash, default_clinic_id = excluded.default_clinic_id, active = 1
    `).run(uid, nome, email, h, clinica, agora);
    db.prepare(`
      INSERT OR REPLACE INTO clinic_members (user_id, clinic_id, role, created_at, accesses, professional_id)
      VALUES (?, ?, 'owner', ?, 'gestao,profissional', ?)
    `).run(uid, clinica, agora, prof);
  }
  if (db.prepare("SELECT 1 FROM users WHERE id = 'usr_admin'").get()) {
    ins("clinic_members", { user_id: "usr_admin", clinic_id: "cli_fisio", role: "owner", created_at: agora, accesses: "", professional_id: null });
  }
}

try {
  ensureDemoDay(db, relogio);
} catch (e) {
  console.log("pulso: dia da clínica médica não montado:", e.message);
}

if (process.argv.includes("--com-sus") || process.env.PULSO_SEED_SUS === "1") {
  try {
    const r = await syncDatasusPackage({ source: "auto" });
    console.log(`pulso: base SUS pronta (${r.filename}, competência ${r.competencia})`);
  } catch (e) {
    console.warn("pulso: não foi possível sincronizar a base SUS:", e.message);
  }
}

console.log("pulso: demonstração completa por nicho pronta");
process.exit(0);
