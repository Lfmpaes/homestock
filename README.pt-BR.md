<div align="center">
  <img src="./public/homestock-icon.svg" alt="Logo do HomeStock" width="96" />

  <h1>HomeStock</h1>

  <p>Gerenciador de estoque doméstico self-hosted para compras, despensa e itens do dia a dia.</p>

  <p>
    <a href="https://github.com/Lfmpaes/homestock/releases"><img src="https://img.shields.io/badge/version-1.0.0--rc3-3d1837?style=flat-square" alt="Versão v1.0.0-rc3" /></a>
    <a href="https://github.com/Lfmpaes/homestock/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/Lfmpaes/homestock/ci.yml?branch=main&style=flat-square&label=CI" alt="Status do CI" /></a>
    <a href="./LICENSE"><img src="https://img.shields.io/badge/license-GPLv3-2f6f4e?style=flat-square" alt="Licença GPLv3" /></a>
  </p>

  <p>
    <a href="./README.md">English</a> · <strong>Português (Brasil)</strong>
  </p>
</div>

<br />

![Painel do HomeStock](./docs/screenshots/home-desktop.png)

<details>
  <summary>Mais capturas de tela (Estoque, Onboarding, Lista de compras, Modo escuro)</summary>
  <br />
  <p align="center">
    <img src="./docs/screenshots/inventory-desktop.png" alt="Tela de estoque no desktop" width="760" />
  </p>
  <p align="center">
    <img src="./docs/screenshots/onboarding-desktop.png" alt="Onboarding guiado no desktop" width="760" />
  </p>
  <p align="center">
    <img src="./docs/screenshots/shopping-mobile.png" alt="Lista de compras no celular" width="280" />
    &nbsp;&nbsp;
    <img src="./docs/screenshots/inventory-dark-mobile.png" alt="Estoque em modo escuro no celular" width="280" />
  </p>
</details>

## Recursos

- **Estoque e marcas:** Controle quantidades, metas de reposição, locais de armazenamento, fotos, códigos de barras e múltiplas marcas ou tamanhos por item.
- **Controle de validade:** Acompanhe itens vencidos ou perto de vencer no painel inicial e veja qual compra usar primeiro.
- **Lista de compras:** Combine sugestões automáticas com itens manuais, dê baixa nas compras em um toque, agrupe por categoria e exporte em texto, CSV ou impressão.
- **Histórico seguro:** Cada ajuste, compra, correção, descarte e mudança de local fica registrado, com opção de desfazer sem apagar dados.
- **Local-first e portável:** Funciona com um único arquivo SQLite, fotos locais em WebP, backup/restauração completo em ZIP e importação/exportação em CSV.
- **PWA instalável:** Interface responsiva para desktop e celular, 5 paletas de cores (claro e escuro), suporte a português (`pt-BR`) e inglês, e leitura offline das páginas visitadas.

## Como começar

### Docker Compose

```bash
git clone https://github.com/Lfmpaes/homestock.git
cd homestock
docker compose up -d --build
```

Abra `http://homestock.localhost:7483` (ou `http://localhost:7483`), crie sua primeira conta em `/setup` e siga o onboarding guiado em 3 etapas para definir preferências da casa, grupos e locais de armazenamento opcionais e um kit inicial. Os dados ficam salvos nos volumes Docker (`homestock-data` e `homestock-uploads`) configurados em [`compose.yaml`](./compose.yaml).

### Local (Bun + Node.js)

Requer Bun `1.3+` e Node.js `22.6+`.

```bash
bun install
bun run build
bun run start
```

Para desenvolvimento local com recarga automática, use `bun run dev`. Para preencher cerca de 50 itens de exemplo após criar o banco, rode `bun run seed:sample`.

Esqueceu a senha da conta? Redefina localmente sem apagar os dados da casa com `bun run reset-password` (no Docker, use o comando Node em [`docs/deployment.md`](./docs/deployment.md#password-recovery)).

## Configuração

O HomeStock funciona sem precisar definir nenhuma variável de ambiente.

| Variável | Descrição | Padrão |
| --- | --- | --- |
| `PORT` | Porta HTTP em que o servidor escuta | `7483` |
| `DATABASE_PATH` | Caminho do arquivo de banco SQLite | `./data/homestock.db` |
| `UPLOADS_DIR` | Diretório das fotos enviadas em WebP | `./data/uploads` |
| `TZ` | Fuso horário do servidor (formato IANA, ex.: `America/Sao_Paulo`) | `UTC` |
| `COOKIE_SECURE` | Defina como `false` apenas para HTTP puro em rede local/Tailnet confiável | `true` em produção |

Para proxy reverso com HTTPS (Caddy/nginx), endereço `homestock.local` na rede local, `systemd`, permissões e atualizações, veja [`docs/deployment.md`](./docs/deployment.md).

## Documentação

- [Implantação](./docs/deployment.md) — Docker, build de produção, proxy reverso e atualizações
- [Backup e restauração](./docs/backup-restore.md) — backup em ZIP pelo app e recuperação manual do SQLite e das fotos
- [Segurança](./docs/security.md) — autenticação, sessões, uploads e proteção de CSV
- [Changelog](./CHANGELOG.md) · [Roadmap](./ROADMAP.md) · [Contribuindo](./CONTRIBUTING.md)

## Licença

O HomeStock é licenciado sob a [GNU General Public License v3.0](./LICENSE).
