# Sistema Gerencial FN-SUS

Sistema web com login e níveis de acesso para os núcleos e as bases regionais da FN-SUS. Funciona **sem servidor próprio**:

- **Telas:** publicadas de graça no **GitHub Pages**.
- **Banco de dados e login:** ficam no **Supabase** (plano gratuito).
- **Permissões:** cada nível só vê o que pode. As regras ficam no próprio banco, então não dá para contorná-las pelo navegador.

![Painel](imagens/tela-painel.png)

## Módulos

| Módulo | O que faz |
|---|---|
| **Painel** | Visão da Direção: tarefas abertas, atrasadas e bloqueadas, escalados e afastados hoje, férias pendentes, situação de cada núcleo e base e as últimas atualizações. |
| **Tarefas e ações** | Cadastro com responsável, prioridade, prazo e progresso. Os profissionais registram o andamento, que fica num histórico com nome e data. |
| **Escalas** | Grade mensal por unidade. Lançamento em lote (12x36, 24x48, 24x72, semanal ou dias da semana escolhidos). Dias de férias aprovadas são ignorados. Exporta CSV e imprime. |
| **Férias e afastamentos** | O profissional solicita; a coordenação ou a Direção aprova ou reprova com parecer. O sistema bloqueia períodos sobrepostos e avisa quando há escala no período. |
| **Recursos humanos** | Cadastro funcional e pessoal, próximas escalas e histórico de férias. Exporta CSV. |
| **Usuários e acessos** | Liberação de acesso por e-mail, bloqueio de contas e senha provisória. |
| **Núcleos e bases** | Cadastro das unidades (administrador). |
| **Auditoria** | Registro de acessos, cadastros, alterações e decisões. |
| **Alerta de desastres** | Módulo reservado para as bases regionais. Será montado quando o modelo for apresentado. |

## Níveis de acesso

| Nível | Alcance |
|---|---|
| **Administrador** | Tudo, inclusive unidades. |
| **Diretor(a)** | Vê e gerencia todas as unidades e libera acessos (exceto de administrador). |
| **Coordenador(a)** | Gerencia **somente a própria unidade**: RH, escalas, férias, tarefas e acessos de profissionais. |
| **Profissional** | Vê e atualiza as tarefas da unidade, vê a escala da unidade (só os nomes dos colegas), consulta os próprios dados e solicita férias. |

---

## Como colocar no ar (passo a passo, cerca de 20 minutos)

### 1. Criar o banco no Supabase
1. Crie uma conta gratuita em **supabase.com**. De preferência use um e-mail institucional da FN-SUS.
2. Clique em **New project**:
   - **Nome:** `fnsus-gestao`.
   - **Database password:** crie uma senha forte e guarde-a.
   - **Region:** **South America (São Paulo)**.
3. Espere o projeto ficar pronto (1 a 2 minutos).

### 2. Criar as tabelas e as regras de acesso
1. Abra o arquivo [`supabase/schema.sql`](supabase/schema.sql) e copie todo o conteúdo.
2. No Supabase, entre em **SQL Editor → New query** e cole o conteúdo.
3. **Na última linha, troque `seu-email@exemplo.com` pelo seu e-mail (em minúsculas).** Esse e-mail será o do administrador.
4. Clique em **Run**. Deve aparecer *Success*.

### 3. Ajustar o login
Em **Authentication → Sign In / Providers → Email**:
- **Desative "Confirm email".** O acesso já é controlado por convite, e o envio gratuito de e-mails do Supabase é limitado a poucas mensagens por hora.
- **Mantenha ativo "Allow new users to sign up".** Mesmo assim, só quem tem convite consegue criar conta.

### 4. Ligar as telas ao banco
1. No Supabase, abra **Project Settings → API Keys**. Copie a chave **anon** ou **publishable**, que é pública por natureza.
2. Na página inicial do projeto (ou em **Project Settings → Data API**), copie a **Project URL** (`https://xxxx.supabase.co`).
3. Abra o arquivo [`docs/config.js`](docs/config.js) e preencha os dois valores.

> ⚠️ **Nunca** coloque a chave `service_role` / `secret` nesse arquivo.

### 5. Publicar no GitHub Pages
1. Envie esta pasta para um repositório no GitHub. O repositório precisa ser **público** para usar o Pages de graça. Isso não expõe dados, porque os dados ficam no Supabase, protegidos por login.
2. No repositório, abra **Settings → Pages**. Em **Source**, escolha **Deploy from a branch**; em **Branch**, escolha **main** e a pasta **/docs**; clique em **Save**.
3. Espere 1 a 2 minutos.
4. O endereço do sistema será: `https://SEU-USUARIO.github.io/fnsus-gestao/`.
5. Volte ao Supabase, abra **Authentication → URL Configuration** e cole esse endereço em **Site URL**.

### 6. Primeiro acesso
1. Abra o endereço do sistema e clique em **"Primeiro acesso? Crie sua senha"**.
2. Use o e-mail que você colocou no passo 2 e crie a sua senha. Você entra como **Administrador**.
3. Em **Núcleos e bases**, ajuste os nomes das unidades. As que vêm cadastradas são exemplos.
4. Em **Usuários e acessos → Liberar acesso**, cadastre o diretor e os coordenadores.
5. O sistema mostra as instruções para enviar a cada pessoa: abrir o endereço, clicar em "Primeiro acesso" e criar a senha com o e-mail cadastrado.

Os coordenadores, por sua vez, liberam o acesso dos profissionais da própria unidade.

---

## Uso no dia a dia

- **Esqueceu a senha:** a coordenação (ou a Direção) abre **Usuários e acessos → Senha provisória**. A pessoa entra com a senha provisória e define uma nova.
- **Desligamento:** em **Usuários e acessos → Editar**, mude a situação para **Bloqueado**. O acesso é cortado na hora.
- **Para atualizar o sistema:** altere os arquivos da pasta `docs` no GitHub. O site se atualiza sozinho em 1 a 2 minutos.

## Limites do plano gratuito do Supabase

- **Pausa por inatividade:** o projeto é **pausado após 7 dias sem nenhum acesso**. Com uso diário isso não acontece. Se acontecer, reative no painel do Supabase.
- **Espaço:** 500 MB de banco, o que basta para muitos anos de registros deste sistema.
- **Backup:** o plano gratuito não oferece backup para download. Exporte periodicamente os CSVs (RH, escalas, férias, tarefas) ou considere o plano Pro.

## LGPD

Os dados de RH (CPF, endereço, contatos) são pessoais. Recomendações:
- Use uma conta institucional no Supabase.
- Libere acesso só a quem precisa.
- Bloqueie contas de pessoas desligadas.
- Revise a **Auditoria** periodicamente.

## Estrutura

```
docs/                    telas (o que vai para o GitHub Pages)
  config.js              endereço e chave pública do Supabase  ← preencher
  dados.js               comunicação com o Supabase
  app.js, style.css      interface
  vendor/supabase.js     biblioteca oficial do Supabase (v2)
supabase/schema.sql      tabelas, regras de acesso, gatilhos e funções
imagens/                 capturas de tela
```
