# PRD — HomeStock

## 1. Visão geral do produto

Nome provisório: HomeStock Tipo de produto: Web app responsivo / Progressive Web App Plataformas principais: Navegadores desktop e mobile Público-alvo: Pessoas e famílias que desejam controlar mantimentos, produtos de limpeza e outros itens de consumo doméstico.

O HomeStock é um gerenciador de estoque doméstico que permite registrar, organizar e acompanhar produtos disponíveis em casa. O sistema deve ajudar o usuário a saber rapidamente:
- Quais itens possui.
- Quantas unidades possui.
- Quais marcas e variações estão disponíveis.
- Quais itens estão abaixo da quantidade desejada.
- Quais produtos precisam ser comprados.
- Quais produtos estão próximos do vencimento.

O estoque será inicialmente dividido em duas categorias principais:
- Despensa: alimentos, bebidas e mantimentos.
- Material de limpeza: produtos de limpeza, lavanderia e conservação da casa.

A arquitetura deverá permitir a inclusão futura de outras categorias, como higiene pessoal, medicamentos, itens para animais, ferramentas e materiais de escritório.

## 2. Problema

Usuários domésticos normalmente controlam seus mantimentos de forma visual, por memória ou por listas manuais. Isso gera problemas como:
- Compra duplicada de produtos que já existem em casa.
- Falta inesperada de itens essenciais.
- Dificuldade para lembrar quais marcas e tamanhos estão disponíveis.
- Produtos vencendo antes de serem utilizados.
- Listas de compras desatualizadas.
- Falta de visão consolidada quando os produtos estão distribuídos em vários locais da casa.
- Dificuldade para controlar produtos comprados em grandes quantidades.

O HomeStock centraliza essas informações e transforma o estoque doméstico em uma lista simples, visual e atualizada.

## 3. Objetivos do produto

### 3.1 Objetivos principais
- Permitir o cadastro rápido de itens domésticos.
- Mostrar o estoque atual por tipo de item.
- Permitir diferentes marcas e variações dentro de um mesmo tipo.
- Permitir que o usuário defina uma meta de estoque para cada tipo de item.
- Identificar automaticamente itens com estoque baixo.
- Facilitar o aumento ou a redução da quantidade disponível.
- Permitir o uso de fotografias tiradas com a câmera ou enviadas como arquivo.
- Gerar uma lista de compras baseada no estoque atual e nas metas configuradas.
- Oferecer uma boa experiência em dispositivos móveis.

### 3.2 Objetivos secundários
- Reduzir desperdícios causados por vencimento.
- Facilitar o planejamento de compras.
- Oferecer histórico básico de entradas e saídas.
- Permitir que mais de uma pessoa da residência consulte e atualize o estoque.
- Preparar o sistema para leitura de códigos de barras e automações futuras.

### 3.3 Não objetivos do MVP

O MVP não será:
- Um sistema de controle financeiro completo.
- Um comparador de preços entre supermercados.
- Um serviço de entrega ou compra automática.
- Um sistema avançado de receitas e nutrição.
- Um ERP para estabelecimentos comerciais.
- Um sistema que controle automaticamente frações exatas de embalagens abertas.

## 4. Público-alvo

### 4.1 Persona principal

Responsável pelas compras da residência

Pessoa que realiza ou organiza as compras da casa e precisa evitar tanto a falta quanto o excesso de produtos.

Necessidades:
- Consultar o estoque antes ou durante uma compra.
- Saber o que está acabando.
- Atualizar quantidades rapidamente.
- Identificar marcas e tamanhos existentes.
- Montar uma lista de compras confiável.

### 4.2 Persona secundária

Morador que consome ou utiliza os produtos

Pessoa que pode não fazer as compras, mas utiliza os produtos e precisa registrar quando algo termina ou está acabando.

Necessidades:
- Reduzir o estoque com poucos toques.
- Informar que uma embalagem acabou.
- Consultar onde determinado item está armazenado.
- Adicionar um produto comprado.

### 4.3 Persona complementar

Usuário que compra em grandes quantidades

Pessoa que aproveita promoções, compra produtos em atacado ou mantém estoque de segurança.

Necessidades:
- Controlar várias unidades da mesma marca.
- Diferenciar tamanhos e versões.
- Acompanhar validade.
- Definir metas de estoque maiores.
- Saber quando o estoque volta ao nível mínimo.

## 5. Conceitos do domínio

### 5.1 Categoria

Agrupamento principal de itens.

Exemplos:
- Despensa.
- Material de limpeza.

### 5.2 Subcategoria

Agrupamento opcional dentro de uma categoria.

Exemplos de despensa:
- Bebidas.
- Massas e grãos.
- Enlatados.
- Laticínios.
- Temperos.
- Café da manhã.
- Congelados.
- Lanches.

Exemplos de material de limpeza:
- Lavanderia.
- Limpeza de cozinha.
- Limpeza de banheiro.
- Limpeza de pisos.
- Acessórios.
- Desinfecção.

### 5.3 Tipo de item

Representa a necessidade genérica controlada pelo usuário.

Exemplos:
- Leite.
- Macarrão.
- Suco.
- Detergente.
- Sabão líquido.
- Sabão em pó.
- Amaciante.
- Esponja.

A meta de estoque será definida prioritariamente nesse nível.

### 5.4 Produto ou variação

Representa uma versão específica de um tipo de item.

Exemplos:
- Leite Piracanjuba Integral 1 L.
- Leite Italac Desnatado 1 L.
- Detergente Ypê Neutro 500 ml.
- Sabão líquido OMO 3 L.

Um tipo pode possuir vários produtos de diferentes marcas, tamanhos, fragrâncias, sabores ou apresentações.

### 5.5 Lote

Representa um conjunto de unidades do mesmo produto com características de compra ou validade em comum.

Exemplo:
- Três unidades de Leite Piracanjuba Integral 1 L, vencendo em 20 de julho.

O lote será opcional no MVP, mas o modelo de dados deverá suportá-lo.

### 5.6 Estoque atual

Soma das quantidades disponíveis de todas as variações pertencentes ao mesmo tipo.

Exemplo:
- 3 leites Piracanjuba.
- 1 leite Italac.
- Estoque total do tipo “Leite”: 4 unidades.

### 5.7 Meta de estoque

Quantidade que o usuário deseja manter disponível para um tipo.

Exemplo:
- Meta de leite: 6 unidades.
- Estoque atual: 4 unidades.
- Quantidade sugerida para compra: 2 unidades.

### 5.8 Estoque mínimo

Limite opcional abaixo do qual o tipo deve ser marcado como urgente.

Exemplo:
- Meta: 6.
- Estoque mínimo: 2.
- Estoque atual: 1.
- Status: crítico.

### 5.9 Local de armazenamento

Local físico onde o produto está guardado.

Exemplos:
- Armário da cozinha.
- Geladeira.
- Freezer.
- Lavanderia.
- Despensa.
- Armário do banheiro.

## 6. Escopo do MVP

O MVP deverá incluir:
- Cadastro e autenticação de usuário.
- Criação de uma residência ou estoque doméstico.
- Categorias e subcategorias.
- Cadastro de tipos de item.
- Cadastro de produtos e variações.
- Controle de quantidade.
- Metas de estoque.
- Imagens por câmera ou arquivo.
- Indicadores de estoque baixo.
- Lista de compras automática e manual.
- Busca e filtros.
- Histórico básico de movimentações.
- Interface responsiva.
- Configurações de unidades e notificações.
- Possibilidade de compartilhar a residência com outros usuários.

## 7. Requisitos funcionais

### RF-01 — Cadastro e acesso

O usuário deverá poder:
- Criar uma conta usando e-mail e senha.
- Entrar e sair da conta.
- Recuperar a senha.
- Manter a sessão ativa de forma segura.
- Excluir a própria conta.
- Exportar seus dados antes da exclusão.

Login social poderá ser incluído após o MVP.

### RF-02 — Residência

O usuário deverá poder:
- Criar uma residência.
- Definir um nome para ela.
- Definir idioma, fuso horário e sistema de unidades.
- Convidar outros usuários.
- Definir permissões para os membros.

Papéis iniciais:
- Administrador: gerencia residência, membros e configurações.
- Membro: consulta e modifica o estoque.
- Visualizador: somente consulta.

### RF-03 — Categorias e subcategorias

O sistema deverá oferecer categorias iniciais de despensa e material de limpeza.

O usuário deverá poder:
- Criar categorias adicionais.
- Editar categorias personalizadas.
- Criar subcategorias.
- Reorganizar itens.
- Arquivar categorias sem excluir o histórico.

Categorias padrão não utilizadas poderão ser ocultadas.

### RF-04 — Cadastro de tipo de item

Para cada tipo, o usuário poderá informar:
- Nome.
- Categoria.
- Subcategoria.
- Unidade de controle.
- Meta de estoque.
- Estoque mínimo.
- Local padrão.
- Imagem padrão.
- Observações.
- Status ativo ou arquivado.

Unidades disponíveis:
- Unidade.
- Pacote.
- Caixa.
- Garrafa.
- Frasco.
- Lata.
- Quilograma.
- Grama.
- Litro.
- Mililitro.
- Rolo.
- Par.
- Outro.

No MVP, o controle deverá priorizar embalagens inteiras. Quantidades decimais poderão ser habilitadas para unidades de peso e volume.

### RF-05 — Cadastro de produto ou variação

Para cada produto, o usuário poderá informar:
- Tipo associado.
- Marca.
- Nome comercial.
- Tamanho da embalagem.
- Unidade da embalagem.
- Sabor, fragrância ou versão.
- Código de barras opcional.
- Imagem.
- Local de armazenamento.
- Observações.
- Status ativo ou arquivado.

Exemplo:
- Tipo: Leite.
- Marca: Piracanjuba.
- Versão: Integral.
- Tamanho: 1 L.
- Quantidade: 3.

### RF-06 — Imagens

O usuário deverá poder:
- Tirar uma foto com a câmera do dispositivo.
- Selecionar uma imagem existente.
- Recortar e rotacionar a imagem.
- Substituir ou excluir a imagem.
- Visualizar uma miniatura antes de salvar.

O sistema deverá:
- Comprimir imagens para reduzir consumo de armazenamento.
- Preservar uma resolução adequada.
- Remover metadados sensíveis, como localização GPS, quando aplicável.
- Aceitar formatos comuns, como JPEG, PNG, Web P e HEIC quando suportado.

### RF-07 — Controle de quantidade

O usuário deverá poder atualizar a quantidade por meio de:
- Botões de incremento e decremento.
- Campo numérico.
- Ação de “adicionar compra”.
- Ação de “consumir uma unidade”.
- Ação de “marcar como acabou”.
- Movimentação em lote.

Toda alteração deverá gerar uma movimentação contendo:
- Quantidade anterior.
- Quantidade alterada.
- Quantidade resultante.
- Tipo da movimentação.
- Usuário responsável.
- Data e hora.
- Observação opcional.

A quantidade não poderá ficar negativa.

### RF-08 — Entrada de compras

O fluxo de entrada deverá permitir:
- Selecionar um produto existente.
- Criar uma nova variação.
- Informar quantidade comprada.
- Informar data da compra.
- Informar data de validade.
- Informar preço opcional.
- Informar local de armazenamento.
- Adicionar uma fotografia.

O usuário poderá repetir rapidamente uma compra anterior.

### RF-09 — Consumo e descarte

O usuário deverá poder registrar:
- Consumo normal.
- Produto finalizado.
- Produto vencido.
- Produto descartado.
- Correção manual de estoque.
- Produto transferido para outro local.

O motivo deverá ser registrado no histórico.

### RF-10 — Metas e status de estoque

Cada tipo poderá ter:
- Meta desejada.
- Estoque mínimo.
- Notificações habilitadas ou desabilitadas.
- Regra de arredondamento para lista de compras.

Status possíveis:
- Sem configuração: nenhuma meta definida.
- Adequado: estoque igual ou superior à meta.
- Abaixo da meta: estoque menor que a meta.
- Baixo: estoque igual ou inferior ao mínimo.
- Sem estoque: quantidade igual a zero.
- Excesso: estoque significativamente acima da meta, quando habilitado.

### RF-11 — Lista de compras

A lista deverá possuir duas fontes:
- Itens adicionados manualmente.
- Itens sugeridos automaticamente com base nas metas.

Para cada item, o sistema deverá mostrar:
- Tipo.
- Produto preferencial, quando definido.
- Quantidade atual.
- Meta.
- Quantidade sugerida.
- Categoria.
- Observação.
- Status de compra.

O usuário deverá poder:
- Alterar a quantidade sugerida.
- Escolher uma marca específica.
- Marcar um item como comprado.
- Desmarcar um item.
- Adicionar itens que não pertencem ao estoque.
- Ocultar uma sugestão.
- Compartilhar a lista.
- Copiar a lista como texto.
- Filtrar por categoria.
- Ordenar conforme o trajeto do supermercado.

Ao confirmar a compra, o sistema deverá oferecer a atualização do estoque.

### RF-12 — Validade

O usuário poderá informar validade por lote ou produto.

O sistema deverá:
- Mostrar produtos vencidos.
- Mostrar produtos próximos do vencimento.
- Permitir configurar quantos dias antes o alerta deve ser exibido.
- Ordenar lotes pelo vencimento mais próximo.
- Recomendar o consumo do lote mais antigo primeiro.

A validade deverá ser opcional.

### RF-13 — Busca, filtros e ordenação

O usuário deverá poder buscar por:
- Nome do tipo.
- Marca.
- Nome comercial.
- Código de barras.
- Categoria.
- Local de armazenamento.
- Observações.

Filtros mínimos:
- Categoria.
- Subcategoria.
- Marca.
- Local.
- Status de estoque.
- Próximo do vencimento.
- Sem imagem.
- Arquivado.

Ordenações mínimas:
- Nome.
- Menor estoque.
- Maior falta em relação à meta.
- Validade mais próxima.
- Última atualização.

### RF-14 — Dashboard

A página inicial deverá mostrar:
- Total de tipos cadastrados.
- Total de unidades ou embalagens.
- Itens abaixo da meta.
- Itens sem estoque.
- Itens próximos do vencimento.
- Itens vencidos.
- Lista de compras resumida.
- Movimentações recentes.
- Atalhos para adicionar produto e registrar compra.

### RF-15 — Histórico

O usuário deverá poder consultar:
- Entradas.
- Consumos.
- Descartes.
- Ajustes.
- Alterações de meta.
- Mudanças de produto.
- Usuário responsável.
- Data e hora.

Filtros deverão permitir localizar movimentações por período, produto, categoria e usuário.

Administradores poderão corrigir ou reverter uma movimentação, preservando o registro original.

### RF-16 — Notificações

O sistema poderá gerar notificações para:
- Item sem estoque.
- Item abaixo do mínimo.
- Produto próximo do vencimento.
- Produto vencido.
- Lista de compras atualizada.
- Convite para residência.

No MVP, as notificações poderão ser exibidas dentro do aplicativo. Notificações push e e-mail poderão ser adicionadas posteriormente.

### RF-17 — Importação e exportação

O usuário deverá poder:
- Exportar o estoque em CSV.
- Exportar a lista de compras como texto ou CSV.
- Fazer backup dos dados em formato estruturado.
- Importar itens de um arquivo CSV usando um modelo fornecido.

### RF-18 — Operação com conexão instável

Como PWA, o aplicativo deverá:
- Permitir a visualização dos dados carregados recentemente sem conexão.
- Manter alterações simples em uma fila local.
- Sincronizar alterações quando a conexão retornar.
- Informar claramente quando existem dados ainda não sincronizados.
- Resolver conflitos sem sobrescrever silenciosamente alterações recentes.

## 8. Fluxos principais

### 8.1 Primeiro acesso
- Usuário cria a conta.
- Cria ou entra em uma residência.
- Escolhe categorias iniciais.
- Define locais de armazenamento.
- Adiciona os primeiros tipos de item.
- Define metas opcionais.
- Registra os produtos e quantidades disponíveis.
- Visualiza o dashboard.

### 8.2 Cadastro de leite de duas marcas
- Usuário cria o tipo “Leite”.
- Define meta de seis unidades.
- Adiciona o produto “Piracanjuba Integral 1 L”.
- Informa quantidade três.
- Adiciona o produto “Italac Integral 1 L”.
- Informa quantidade um.
- O sistema calcula estoque total de quatro.
- O sistema sugere comprar duas unidades.

### 8.3 Atualização rápida após consumo
- Usuário localiza o produto.
- Pressiona o botão de redução.
- O sistema reduz uma unidade.
- O estoque agregado do tipo é recalculado.
- Caso fique abaixo da meta, a lista de compras é atualizada.

### 8.4 Registro de compra
- Usuário abre a lista de compras.
- Marca os produtos comprados.
- Informa marcas e quantidades.
- Confirma a compra.
- O sistema cria as entradas de estoque.
- Os itens atendidos são removidos ou atualizados na lista.

### 8.5 Produto próximo do vencimento
- O sistema identifica um lote dentro da janela de alerta.
- O produto aparece no dashboard.
- O usuário abre os detalhes.
- O sistema mostra quantidade, localização e validade.
- O usuário registra consumo ou descarte.

## 9. Estrutura de navegação

Navegação principal:
- Início.
- Estoque.
- Lista de compras.
- Histórico.
- Configurações.

Dentro de Estoque:
- Todos.
- Despensa.
- Material de limpeza.
- Categorias personalizadas.
- Locais.
- Estoque baixo.
- Próximos do vencimento.
- Arquivados.

A navegação mobile deverá utilizar barra inferior ou menu compacto com acesso rápido à ação de adicionar.

## 10. Modelo de dados conceitual

### User
- id
- name
- email
- password_hash
- avatar_url
- language
- timezone
- created_at
- updated_at

### Household
- id
- name
- default_unit_system
- created_at
- updated_at

### Household Member
- household_id
- user_id
- role
- joined_at

### Category
- id
- household_id
- name
- icon
- parent_category_id
- is_default
- is_archived
- sort_order

### Storage Location
- id
- household_id
- name
- description
- is_archived

### Item Type
- id
- household_id
- category_id
- name
- control_unit
- target_quantity
- minimum_quantity
- default_location_id
- image_url
- notes
- is_archived
- created_at
- updated_at

### Product Variant
- id
- item_type_id
- brand
- commercial_name
- variant_name
- package_size
- package_unit
- barcode
- image_url
- preferred
- notes
- is_archived
- created_at
- updated_at

### Inventory Batch
- id
- product_variant_id
- location_id
- quantity
- purchase_date
- expiration_date
- unit_price
- currency
- notes
- created_at
- updated_at

### Inventory Movement
- id
- household_id
- product_variant_id
- batch_id
- user_id
- movement_type
- quantity_delta
- quantity_before
- quantity_after
- reason
- created_at

### Shopping List Item
- id
- household_id
- item_type_id
- preferred_product_variant_id
- source
- suggested_quantity
- requested_quantity
- status
- notes
- created_at
- updated_at

### Notification
- id
- user_id
- household_id
- type
- title
- message
- related_entity_type
- related_entity_id
- read_at
- created_at

## 11. Regras de negócio
- Um tipo pode possuir zero ou mais produtos.
- Um produto pertence a apenas um tipo.
- O estoque total de um tipo é a soma de seus produtos e lotes ativos.
- A quantidade não pode ser negativa.
- Produtos arquivados permanecem no histórico.
- A exclusão definitiva deve ser evitada quando existirem movimentações.
- A quantidade sugerida de compra será:

máximo(meta - estoque atual, 0)
- Itens adicionados manualmente à lista não serão removidos automaticamente.
- Sugestões automáticas poderão ser removidas quando a meta for atingida.
- A validade de um lote não altera automaticamente sua quantidade.
- Produtos vencidos continuam no estoque até que o usuário registre consumo, descarte ou ajuste.
- Metas pertencem ao tipo, não à marca, no MVP.
- Uma variação poderá ser marcada como preferencial para sugestões de compra.
- Ajustes manuais deverão exigir um motivo opcional ou obrigatório, conforme configuração.
- Todas as datas deverão respeitar o fuso horário da residência.

## 12. Experiência do usuário

### Princípios
- Atualizações de quantidade devem exigir no máximo dois toques.
- O estoque deve ser compreensível sem abrir detalhes.
- As diferenças entre tipo, marca e variação devem ser visualmente claras.
- As ações mais comuns devem permanecer acessíveis no mobile.
- O sistema não deve exigir o preenchimento de validade, preço ou código de barras.
- Formulários devem utilizar valores anteriores como sugestões.
- Erros devem ser reversíveis sempre que possível.

### Visualização de um tipo

Cada cartão de tipo deverá mostrar:
- Imagem.
- Nome.
- Estoque total.
- Meta.
- Status.
- Barra de progresso.
- Quantidade sugerida para compra.
- Botões rápidos de adicionar e remover.

Ao expandir o cartão, deverão aparecer as marcas, variações, quantidades, locais e validades.

## 13. Requisitos não funcionais

### Desempenho
- Carregamento inicial em até três segundos em uma conexão móvel comum.
- Resposta visual de ações rápidas em até 300 ms.
- Uso de carregamento progressivo para imagens.
- Paginação ou virtualização para estoques grandes.

### Disponibilidade
- Meta inicial de disponibilidade mensal de 99,5%.
- Backups regulares.
- Recuperação documentada para falhas de banco de dados.

### Segurança
- Comunicação exclusivamente por HTTPS.
- Senhas armazenadas com algoritmo de hash apropriado.
- Controle de acesso por residência.
- Validação de arquivos enviados.
- Limite de tamanho e tipo de imagem.
- Proteção contra CSRF, XSS, injeção e abuso de API.
- Registro de eventos administrativos.
- Sessões revogáveis.

### Privacidade
- Coletar somente os dados necessários.
- Não utilizar fotografias para treinamento sem consentimento explícito.
- Permitir exclusão e exportação de dados.
- Remover metadados de localização das imagens.
- Seguir princípios aplicáveis da LGPD.

### Acessibilidade
- Compatibilidade com navegação por teclado.
- Textos alternativos para imagens.
- Contraste adequado.
- Indicadores que não dependam exclusivamente de cor.
- Suporte a leitores de tela.
- Áreas de toque adequadas em dispositivos móveis.
- Conformidade pretendida com WCAG 2.2 nível AA.

### Compatibilidade

Suporte às versões atuais dos principais navegadores:
- Chrome.
- Firefox.
- Edge.
- Safari.

## 14. Métricas de sucesso

### Ativação
- Percentual de usuários que cadastram pelo menos cinco tipos no primeiro dia.
- Percentual que define ao menos uma meta.
- Tempo médio para concluir a configuração inicial.

### Engajamento
- Usuários ativos semanalmente.
- Quantidade de atualizações de estoque por residência.
- Uso da lista de compras.
- Quantidade de itens adicionados pela câmera.

### Retenção
- Retenção em sete, trinta e noventa dias.
- Percentual de residências que continuam atualizando o estoque.
- Frequência média de retorno.

### Eficiência
- Tempo médio para registrar uma compra.
- Tempo médio para reduzir uma unidade.
- Percentual de sugestões de compra aceitas.
- Percentual de itens vencidos registrados antes do descarte.

### Qualidade
- Taxa de erros em movimentações.
- Taxa de falha no envio de imagens.
- Número de conflitos de sincronização.
- Chamados relacionados a inconsistências de quantidade.

## 15. Critérios de aceitação do MVP

O MVP será considerado funcional quando:
- Um usuário puder criar uma conta e uma residência.
- O usuário puder cadastrar categorias, tipos e produtos.
- Um tipo puder conter produtos de marcas diferentes.
- O sistema calcular corretamente o estoque agregado.
- O usuário puder definir meta e estoque mínimo.
- O sistema identificar itens abaixo da meta.
- O usuário puder aumentar ou reduzir quantidades rapidamente.
- Toda alteração gerar um registro no histórico.
- O usuário puder adicionar uma imagem por câmera ou arquivo.
- A lista de compras puder ser gerada automaticamente.
- O usuário puder confirmar uma compra e atualizar o estoque.
- A interface funcionar adequadamente em desktop e mobile.
- Dois membros da mesma residência puderem consultar o mesmo estoque.
- Um usuário sem permissão não puder acessar outra residência.
- O usuário puder exportar seus dados básicos.

## 16. Roadmap sugerido

### Fase 1 — MVP
- Usuários e residências.
- Categorias.
- Tipos e produtos.
- Quantidades e metas.
- Imagens.
- Dashboard.
- Lista de compras.
- Histórico.
- Interface responsiva.

### Fase 2 — Controle avançado
- Lotes e validade.
- Notificações push.
- Funcionamento offline aprimorado.
- Importação por CSV.
- Compartilhamento avançado.
- Preferências de marcas.
- Locais de armazenamento.

### Fase 3 — Automação
- Leitura de código de barras.
- Reconhecimento de rótulos por imagem.
- Sugestão automática de cadastro.
- Entrada de vários produtos por fotografia.
- Integração com notas fiscais, quando tecnicamente e legalmente viável.
- Sugestões baseadas no consumo histórico.

### Fase 4 — Inteligência doméstica
- Previsão de quando um produto acabará.
- Metas dinâmicas conforme o consumo.
- Comparação entre períodos.
- Orçamento estimado da lista.
- Integração com assistentes domésticos.
- Sugestões de receitas com base na despensa.
- API pública e integrações externas.

## 17. Riscos

### Estoque desatualizado

O sistema depende da colaboração dos moradores.

Mitigações:
- Atualizações rápidas.
- Atalhos na tela inicial.
- Notificações.
- Histórico reversível.
- Possível uso futuro de códigos de barras.

### Complexidade excessiva

Muitos campos podem tornar o cadastro cansativo.

Mitigações:
- Apenas nome, tipo e quantidade serão obrigatórios.
- Campos avançados permanecerão recolhidos.
- Reutilização de informações anteriores.
- Cadastro rápido e cadastro completo separados.

### Ambiguidade de unidades

Produtos podem ser controlados por unidade, peso ou volume.

Mitigações:
- Unidade de controle configurável.
- Separação entre quantidade de embalagens e tamanho da embalagem.
- Conversões somente quando forem seguras.

### Fotografias inadequadas

Arquivos muito grandes ou incompatíveis podem causar falhas.

Mitigações:
- Compressão no cliente.
- Validação de formato.
- Conversão para formato padronizado.
- Limites de tamanho.

### Conflitos entre moradores

Duas pessoas podem atualizar o mesmo produto simultaneamente.

Mitigações:
- Movimentações atômicas.
- Controle de versão.
- Histórico completo.
- Alertas em caso de conflito.

## 18. Premissas
- O produto será inicialmente direcionado para uso residencial.
- A unidade principal será a quantidade de embalagens.
- Metas serão configuradas por tipo de item.
- Preço e validade serão opcionais.
- Cada usuário poderá participar de mais de uma residência no futuro.
- A experiência mobile terá prioridade.
- O sistema deverá ser internacionalizável desde o início.
- Português brasileiro e inglês serão os primeiros idiomas.
- A moeda padrão será determinada pela residência.
- O armazenamento de imagens utilizará um serviço separado do banco de dados principal.

## 19. Questões para decisão durante o design técnico
- O MVP deverá permitir quantidades fracionárias para embalagens abertas?
- Sugestões automáticas serão adicionadas diretamente à lista ou exibidas separadamente?
- Um produto vencido deverá continuar contando no estoque disponível?
- Membros poderão alterar metas ou apenas administradores?
- A lista de compras será única ou poderá haver várias listas?
- Haverá suporte a múltiplas residências já no MVP?
- O histórico poderá ser editado ou apenas revertido?
- Qual será o limite de imagens por produto?
- Será necessário manter imagens diferentes por lote?
- O usuário poderá definir metas por marca além da meta geral do tipo?

A recomendação inicial é manter o MVP simples: embalagens inteiras, uma lista ativa por residência, metas por tipo e histórico corrigido por movimentações de reversão.
