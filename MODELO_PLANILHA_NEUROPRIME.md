# Modelo de Planilha — Método NeuroPrime (Google Sheets & Google Drive)

Este documento define a estrutura exata da planilha compatível com a integração do **Método NeuroPrime** para armazenamento de leads e resultados do diagnóstico comportamental no Google Drive / Google Sheets.

---

## 1. Visão Geral do Arquivo no Google Drive

- **Pasta sugerida no Drive:** `Método NeuroPrime — Drive`
- **Nome sugerido da planilha:** `Método NeuroPrime — Modelo de Leads`
- **Abas recomendadas:**
  1. `Leads NeuroPrime` (obrigatória para gravação automática dos registros via API)
  2. `Resumo e Métricas` (opcional — painel automático com fórmulas ligadas à aba principal)

> **Compatibilidade com a integração:** Ao selecionar uma planilha existente no aplicativo, a integração lê automaticamente os nomes reais das abas disponíveis e grava cada novo diagnóstico usando `valueInputOption=RAW` a partir da coluna `A`. Portanto, manter a ordem exata das **13 colunas (`A` até `M`)** na primeira linha da aba de destino garante 100% de compatibilidade.

---

## 2. Aba 1: `Leads NeuroPrime` (Estrutura das Colunas)

| Coluna | Cabeçalho Exato (Linha 1) | Tipo de Dado | Origem na Integração | Valores Permitidos / Exemplo |
| :---: | :--- | :--- | :--- | :--- |
| **A** | `Protocolo` | Texto | Gerado pelo servidor | `NP-3F9A12` |
| **B** | `Data/Hora` | Texto (ISO-8601 UTC) | Timestamp do envio | `2026-11-26T13:10:00.000Z` |
| **C** | `Nome` | Texto | Formulário do lead | `Mariana Albuquerque` |
| **D** | `E-mail` | Texto | Formulário do lead | `mariana@exemplo.com.br` |
| **E** | `WhatsApp` | Texto | Formulário (com DDD) | `(11) 99999-9999` |
| **F** | `Índice Geral (%)` | Número inteiro (`0–100`) | Cálculo do `quizEngine` | `67` |
| **G** | `Nível` | Texto (enum) | Classificação geral | `Baixo`, `Moderado`, `Elevado` ou `Crítico` |
| **H** | `Pilar Prioritário` | Texto (enum) | Maior pontuação entre pilares | `Profissional`, `Emocional` ou `Relacionamentos` |
| **I** | `Profissional (%)` | Número inteiro (`0–100`) | Pilar Profissional | `83` |
| **J** | `Emocional (%)` | Número inteiro (`0–100`) | Pilar Emocional | `67` |
| **K** | `Relacionamentos (%)` | Número inteiro (`0–100`) | Pilar Relacionamentos | `50` |
| **L** | `Status de Contato` | Texto (lista suspensa) | Padrão inicial `Novo` | `Novo`, `Em contato`, `Devolutiva realizada`, `Aguardando retorno`, `Encerrado` |
| **M** | `Observações` | Texto livre | Preenchimento manual | `""` (vazio no envio inicial) |

### Regras de Classificação (`Nível` — Coluna G)

- `0%` a `24%` → `Baixo`
- `25%` a `49%` → `Moderado`
- `50%` a `74%` → `Elevado`
- `75%` a `100%` → `Crítico`

### Validação de Dados Recomendada (Coluna `L: Status de Contato`)

Configure uma lista suspensa na faixa `L2:L1000` com as opções:

- `Novo`
- `Em contato`
- `Devolutiva realizada`
- `Aguardando retorno`
- `Encerrado`

---

## 3. Aba 2: `Resumo e Métricas` (Fórmulas Compatíveis com Google Sheets)

Crie uma segunda aba chamada **`Resumo e Métricas`** com o cabeçalho na linha 1 e as fórmulas abaixo na coluna `B`:

| Célula | Coluna A (`Indicador — Método NeuroPrime`) | Coluna B (`Valor` — Fórmula) |
| :---: | :--- | :--- |
| **1** | `Indicador — Método NeuroPrime` | `Valor` |
| **2** | `Total de Leads Captados` | `=COUNTA('Leads NeuroPrime'!A2:A)` |
| **3** | `Média do Índice Geral (%)` | `=IFERROR(ROUND(AVERAGE('Leads NeuroPrime'!F2:F), 1), 0)` |
| **4** | `Pilar Prioritário: Profissional` | `=COUNTIF('Leads NeuroPrime'!H2:H, "Profissional")` |
| **5** | `Pilar Prioritário: Emocional` | `=COUNTIF('Leads NeuroPrime'!H2:H, "Emocional")` |
| **6** | `Pilar Prioritário: Relacionamentos` | `=COUNTIF('Leads NeuroPrime'!H2:H, "Relacionamentos")` |
| **7** | `Nível Crítico` | `=COUNTIF('Leads NeuroPrime'!G2:G, "Crítico")` |
| **8** | `Nível Elevado` | `=COUNTIF('Leads NeuroPrime'!G2:G, "Elevado")` |
| **9** | `Status: Novo` | `=COUNTIF('Leads NeuroPrime'!L2:L, "Novo")` |
| **10** | `Status: Devolutiva realizada` | `=COUNTIF('Leads NeuroPrime'!L2:L, "Devolutiva realizada")` |

> **Observação de localidade no Google Sheets:** Se você colar as fórmulas manualmente em uma planilha configurada em Português (Brasil) que exija ponto e vírgula, substitua `,` por `;` (por exemplo: `=SEERRO(ARRED(MÉDIA('Leads NeuroPrime'!F2:F); 1); 0)`). Quando a planilha é criada pelo botão **Criar Modelo no Drive** dentro do aplicativo, a API do Google Sheets já converte automaticamente as fórmulas para o idioma da sua conta.

---

## 4. Modelo CSV Pronto para Importação Manual

Copie e salve como `.csv` (UTF-8) caso queira importar diretamente para o Google Drive via **Arquivo > Importar**:

```csv
Protocolo,Data/Hora,Nome,E-mail,WhatsApp,Índice Geral (%),Nível,Pilar Prioritário,Profissional (%),Emocional (%),Relacionamentos (%),Status de Contato,Observações
NP-EXEMPLO,2026-11-26T09:30:00.000Z,Exemplo — Mariana Albuquerque,mariana@exemplo.com.br,(11) 99999-9999,67,Elevado,Profissional,83,67,50,Novo,Linha de exemplo — pode excluir após importar
```
