# Pulso

**Sistema para clínicas.** Agenda com sinal no Pix, recepção com caixa, prontuário em 3D, BPA do SUS, WhatsApp com IA, financeiro, CRM e o site da clínica.

> [!WARNING]
> **Versão beta.** O Pulso ainda está em teste. Use com dados de demonstração e não cadastre pacientes reais até as validações terminarem. O arquivo do BPA é gerado no formato do BPA Magnético, mas confira cada remessa no BPA Magnético antes de enviar à secretaria.

## Instalação rápida

**Mac ou Linux:**

```bash
git clone https://github.com/HROSHEY/pulse-sistema-clinicas.git
cd pulse-sistema-clinicas
./instalar.sh
npm start
```

**Windows (PowerShell):**

```powershell
git clone https://github.com/HROSHEY/pulse-sistema-clinicas.git
cd pulse-sistema-clinicas
powershell -ExecutionPolicy Bypass -File instalar.ps1
npm start
```

Abra <http://127.0.0.1:4320/admin> e crie a conta de quem manda na clínica. Precisa do Node.js 22.13 ou mais novo. Prefere Docker? Veja [Docker e Dokploy](#docker-e-dokploy).

Quer só dar uma olhada antes? Rode `npm run demo` no lugar de `npm start`, abra <http://127.0.0.1:4320/admin?demo> e entre na clínica de exemplo, cheia de pacientes, agenda e financeiro. A demonstração fica desligada no `npm start` e não tem senha fixa: cada instalação gera a sua e mostra no terminal. Também dá para ver como cada pessoa da equipe enxerga o sistema: `?demo=recepcao`, `?demo=enfermagem` ou `?demo=medico`.

## Sobre

Sistema de gestão para clínicas particulares e credenciadas ao SUS. Junta o site que agenda sozinho, a recepção, o consultório e a gestão numa aplicação local, com dados em SQLite na sua máquina.

> Cada pessoa da equipe vê só o que é dela, no espírito do PEC: a recepção cuida de fila, agenda, conversas e caixa e **nunca vê prontuário**; a enfermagem faz a escuta; quem atende abre o prontuário; a gestão vê tudo.

## O que o sistema reúne

- **Site da clínica e agendamento:** página pronta com fotos, serviços e horários livres. O paciente marca sozinho e paga o sinal no Pix; horário ocupado é recusado.
- **Agenda Blindada:** dia e semana, encaixes, bloqueios, confirmação e reagendamento pelo link do paciente.
- **Recepção e caixa:** fila do dia, chegada, Pix com QR e copia e cola gerado na hora, dinheiro com troco, cartão, e o caixa de hoje separado por forma de pagamento.
- **Fila e TV:** chamada na TV da recepção com voz em português, sala de espera ao vivo e prioridade por risco. A TV abre com um código secreto no link: clique em **TV** no painel e use esse endereço no aparelho.
- **Prontuário:** evolução com CID-10 (15.615) e SIGTAP (5.572), problemas do paciente, exames, anexos, impressão A4 e mapa do corpo em 3D.
- **Especialidades:** cardiologia com coração 3D, odontologia com arcada 3D e odontograma, fisioterapia com mapa da dor, cada uma com a ficha do seu CBO.
- **BPA e auditoria do SUS:** arquivo do BPA Magnético por prefeitura, gerado das evoluções, com a auditoria segurando o que seria glosado.
- **Conversas no WhatsApp:** todas as conversas da clínica num lugar, setores, e uma IA que responde, triagem e passa para a equipe em assunto de saúde.
- **CRM e recuperação:** funil Kanban, orçamentos parados, faltas e retornos vencidos com mensagem pronta.
- **Financeiro:** quanto entrou, quanto sobrou, repasse por profissional, recibo A4 e cobrança Pix.
- **Relatórios e contratos:** números do mês, pacotes com parcelas e sessões, convênios com teto.
- **Radar SUS:** base oficial DATASUS/SIGTAP, preço SUS de cada serviço e mudanças da tabela mês a mês.
- **Agência e API:** clone uma clínica de exemplo, chaves de API e webhooks para n8n, ZapFlow e afins.

## Recepção e caixa

A recepcionista recebe direto na fila do dia, em **Atendimentos**. Todo paciente com valor em aberto tem o botão **Receber**, já com o que falta pagar (preço menos o sinal do site).

| Forma | Como funciona |
| --- | --- |
| **Pix** | O Pulso gera o QR e o copia e cola na hora, com a chave Pix da clínica e o valor certo. O paciente paga, cai direto na conta da clínica, e a recepção confirma em **Pix caiu, confirmar**. Se ele pagar a chave sem o QR, é só escolher Pix e confirmar. |
| **Dinheiro** | Informe quanto o paciente entregou e o Pulso mostra o troco. |
| **Débito ou crédito** | Passou na maquininha, confirma. |

Ao lado da fila fica o **Caixa de hoje**: o total do dia e quanto entrou em dinheiro, Pix, débito e crédito. O dinheiro é o que tem que estar na gaveta no fim do dia. Relatórios, despesas e repasse ficam com a gestão.

A chave Pix da clínica é cadastrada pela gestão em **Estúdio do Site**. Sem ela, o botão de gerar QR avisa o que falta.

## Tecnologias

- **Interface:** React 19, TypeScript, Vite, three.js (corpo 3D) e lucide-react.
- **Servidor:** Node.js, Express 5 e módulos ES.
- **Persistência:** SQLite local (`node:sqlite`), com as tabelas criadas e atualizadas pelo próprio servidor.
- **Integrações:** Pix EMVCo com QR, WhatsApp, provedores de IA com chave própria, base DATASUS/SIGTAP, webhooks e API v1.

## Requisitos

- Node.js 22.13 ou superior (recomendado: a versão LTS).
- npm (vem junto com o Node).
- Para WhatsApp, IA e outras integrações, as contas e chaves de cada serviço, configuradas dentro do Pulso.

## Instalação e execução

Com o instalador (instala as dependências e gera a interface):

```bash
git clone https://github.com/HROSHEY/pulse-sistema-clinicas.git
cd pulse-sistema-clinicas
./instalar.sh        # no Windows: powershell -ExecutionPolicy Bypass -File instalar.ps1
npm start
```

Ou na mão:

```bash
npm ci
npm run build
npm start
```

Abra <http://127.0.0.1:4320>. O site da clínica fica na raiz e o painel em `/admin`.

### Docker e Dokploy

O repositório tem um `Dockerfile`.

```bash
docker build -t pulso .
docker run -d --name pulso --restart unless-stopped -p 4320:4320 -v pulso-data:/app/data pulso
```

Abra <http://127.0.0.1:4320/admin>. Para parar e iniciar de novo: `docker stop pulso` e `docker start pulso`. Os dados continuam no volume `pulso-data`.

**No Dokploy:** crie um serviço do tipo **Application**, escolha **GitHub** como fonte e informe `https://github.com/HROSHEY/pulse-sistema-clinicas`. O Dokploy acha o `Dockerfile` sozinho. Coloque a porta do container `4320`, ligue um domínio com HTTPS pelo proxy da plataforma e adicione um volume persistente com destino **`/app/data`**.

- **`/app/data` é obrigatório:** é ali que ficam o banco, a chave de criptografia, a sessão do WhatsApp, fotos, exames e anexos. Sem o volume, tudo some a cada deploy.
- **Crie sua conta logo depois do deploy.** Em produção, a primeira conta pede o **código de instalação** que aparece no log do servidor ao iniciar (ou o valor de `PULSO_SETUP_TOKEN`).
- Faça backup de `/app/data` antes de atualizar. Para atualizar, faça o redeploy mantendo o mesmo volume.

### Num servidor (VPS), use um domínio com HTTPS

Coloque um proxy com HTTPS na frente: o do Dokploy ou Coolify, Caddy (`seu-dominio { reverse_proxy 127.0.0.1:4320 }`) ou Nginx com Let's Encrypt. Se o proxy estiver em outra máquina, informe-o em `PULSO_TRUST_PROXY`. Com `NODE_ENV=production` o Pulso desliga a demonstração, fecha o CORS e passa a pedir o código de instalação.

| Variável | Para quê |
| --- | --- |
| `PORT` / `HOST` | Porta (padrão `4320`) e endereço (padrão `127.0.0.1`; no Docker, `0.0.0.0`). |
| `NODE_ENV=production` | Modo produção: sem demo, CORS fechado e código de instalação. |
| `PULSO_SETUP_TOKEN` | Código de instalação fixo (senão um aleatório sai no log). |
| `PULSO_PUBLIC_URL` | Endereço da clínica na internet (ex.: `https://pulso.suaclinica.com.br`). É ele que vai nos links de confirmação, triagem e Pix. Sem ela, o Pulso usa o endereço por onde a equipe entrou no painel. |
| `PULSO_TRUST_PROXY` | Proxy reverso confiável (ex.: `1`, `loopback`, `10.0.0.0/8`). |
| `PULSO_DEMO=1` | Liga a clínica de demonstração (vem desligada). Não use num servidor aberto. |
| `PULSO_DEMO_PASSWORD` | Senha opcional das contas de demonstração por nicho criadas por `npm run seed:demo`. |
| `PULSO_DATASUS_MIRROR_REPO` | Espelho HTTP público do BDSIA usado automaticamente quando o FTP do DATASUS está inacessível (padrão `RenatoKR/SIASUS`; `0` desativa). |
| `PULSO_PUBLIC_RATE_MAX` | Quantas gravações pelo site cada IP faz a cada 15 min (padrão `20`). |
| `PULSO_PUBLIC_LINK_DAYS` | Dias depois da consulta em que os links de confirmação e triagem ainda abrem (padrão `7`). |
| `PULSO_PUBLIC_CLINIC_LIST=1` | Mostra a lista pública de clínicas da instalação (vem fechada). |

### Desenvolvimento

Em um terminal, o servidor:

```bash
npm start
```

Em outro, o Vite:

```bash
npm run dev
```

## Primeiro acesso

Na primeira vez que abre o painel, o Pulso pede a conta de quem manda na clínica e depois guia o primeiro acesso, passo a passo:

1. **Clínica:** nome, especialidade, WhatsApp e endereço.
2. **Horário:** dias e horas de atendimento.
3. **Equipe:** se você também atende e quem mais atende.
4. **Serviços:** o que a clínica oferece, quanto custa e, se atende SUS, o código SIGTAP.
5. **SUS (só se atende SUS):** CNES e as prefeituras que pagam, já com contrato criado.
6. **Pagamento:** chave Pix e se cobra sinal no agendamento.

Dá para pular e voltar depois. Recepção, enfermagem e profissionais entram com o acesso que a gestão der para cada um.

### Esqueceu a senha?

No computador ou servidor onde o Pulso roda, na pasta do projeto:

```bash
node scripts/usuario.mjs --email voce@clinica.com --senha 'SenhaNovaForte!2026'
```

No Docker: `docker exec -it pulso node scripts/usuario.mjs --email voce@clinica.com --senha '...'`.

## Comandos disponíveis

| Comando | Uso |
| --- | --- |
| `npm run dev` | Inicia a interface Vite para desenvolvimento. |
| `npm run build` | Gera a interface de produção em `dist/`. |
| `npm run typecheck` | Verifica os tipos TypeScript sem emitir arquivos. |
| `npm start` | Inicia o servidor Express e serve a aplicação. |
| `npm run seed:demo` | Popula a demonstração completa por nicho (clínica médica, odontologia e fisioterapia, com contratos, conversas simuladas e vínculos SUS; `--com-sus` sincroniza também a base BDSIA). |
| `npm test` | Roda a bateria de testes: Pix, agenda, fila, recepção e caixa, prontuário, SUS, IA e segurança. |

## Estrutura do projeto

```text
server/                 API, SQLite, regras de negócio e integrações
server/fila.mjs         Fila do dia, recepção, caixa, exames e tarefas
server/pix.mjs          Pix EMVCo (payload, CRC16 e QR)
server/datasus.mjs      Base DATASUS/SIGTAP e diferenças do mês
server/whatsapp.mjs     WhatsApp e conversas
server/ai.mjs           IA das conversas e do consultório
server/bpa.mjs          Produção do mês e arquivo do BPA Magnético
src/                    Aplicação React e telas
public/anatomia/        Modelos 3D (corpo, coração, arcada e vasos)
scripts/                Testes e o utilitário de usuário
data/                   Banco local, chaves e arquivos (nunca vai para o git)
```

## Dados e segurança

- O banco e os arquivos da clínica ficam em `data/`. Faça backup dessa pasta antes de atualizar ou migrar.
- **Não publique nem inclua `data/`, bancos SQLite, chaves, tokens ou sessões do WhatsApp em commits, pacotes ou prints.** Perder a chave local impede ler os segredos que já estavam cifrados.
- A recepção nunca recebe dado clínico: o servidor corta o prontuário antes de responder, não só a tela.
- Senhas com scrypt, sessão HttpOnly, proteção contra força bruta e CSRF, CORS fechado, webhooks que não alcançam a rede interna e chaves de API limitadas.
- O banco **não é criptografado inteiro** (só senhas, chaves e tokens são). Use disco criptografado no servidor (FileVault, BitLocker, LUKS ou o volume criptografado do seu provedor) e backup criptografado.

## LGPD, termos e privacidade

Dados de saúde são **dados sensíveis** pela LGPD. A clínica que instala o Pulso é a controladora deles. O que o Pulso já faz por ela:

- **Aviso de privacidade pronto** para o paciente, em [`/privacidade.html`](./POLITICA-DE-PRIVACIDADE.md), com link no agendamento, na triagem e no login. Troque os campos entre colchetes pelos dados da sua clínica.
- **[Termos de uso](./TERMOS-DE-USO.md)** do software, em `/termos-de-uso.html`.
- **Cópia dos dados (art. 18):** na ficha do paciente, a gestão clica em **Baixar dados** e recebe um arquivo com cadastro, consultas, prontuário, exames, pagamentos e conversas.
- **Saída do cadastro:** **Remover** na ficha. Quem já foi atendido é **arquivado** (some das listas e do CRM, e o prontuário fica guardado 20 anos, como manda a Lei 13.787/2018). Quem nunca foi atendido é apagado de verdade.
- **Consentimento sem caixa marcada:** na triagem o paciente marca sozinho que leu o aviso.
- **Registro de acessos:** login, exportação, remoção e mudanças sensíveis ficam no registro de auditoria.
- **Cada um vê o seu:** recepção sem prontuário, TV só com primeiro nome e inicial, link de triagem secreto.

## Documentação relacionada

- [Termos de uso](./TERMOS-DE-USO.md)
- [Aviso de privacidade](./POLITICA-DE-PRIVACIDADE.md)

## Componentes de terceiros

- Mascote feito com o [Open Bot Avatar](https://github.com/DominikScholz/open-bot-avatar) (MIT).
- Modelo 3D do corpo: *Écorché*, licença [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) (veja `public/anatomia`).
- Coração, arcada e vasos em 3D: [BodyParts3D](https://lifesciencedb.jp/bp3d/) © The Database Center for Life Science (DBCLS), licença [CC BY-SA 2.1 Japão](https://creativecommons.org/licenses/by-sa/2.1/jp/), empacotados via OrganUI (código MIT).
- Fotos dos especialistas: [Pexels](https://www.pexels.com) (Polina Zimmerman, Antoni Shkraba e outros; veja `public/novidades/CREDITOS.md`).
- Tabelas SIGTAP, CID-10 e municípios: dados públicos do DATASUS e do IBGE.

## Licença

[MIT](./LICENSE).
