# AutoCost

Projeto de Front-End do curso de Análise e Desenvolvimento de Sistemas da UNIT-PE.

O AutoCost estima quanto custa manter um veículo por mês e por quilômetro. O painel reúne gastos como combustível, seguro, IPVA e manutenção. O histórico permite filtrar os lançamentos por veículo, categoria e período.

## Como executar

1. Baixe o repositório e abra a pasta que contém `index.html` no VS Code.
2. Com a extensão Live Server instalada, clique com o botão direito em `index.html` e escolha **Open with Live Server**.
3. Entre com um e-mail fictício e uma senha de teste de pelo menos seis caracteres. Por exemplo, use `teste@example.com` e `123456`.

Use uma conexão com a internet para carregar o Bootstrap, os ícones Lucide e a fonte Inter.

## Como conferir os cálculos

No primeiro acesso, o Honda Civic de exemplo percorre 1.000 km por mês e tem R$ 1.740,00 em despesas mensais, o equivalente a R$ 1,74 por km. Cadastre uma despesa avulsa de R$ 100,00 no mês atual para esse veículo. O painel deve passar a mostrar R$ 1.840,00 por mês e R$ 1,84 por km.

O sistema divide as despesas anuais por 12. Para itens com vida útil em quilômetros, divide o valor pela distância prevista e multiplica o resultado pela quilometragem mensal do veículo.

## Tecnologias e limites do protótipo

As seis páginas usam HTML, CSS, Bootstrap e JavaScript. Os dados ficam no `localStorage` do navegador. Não há integração com servidor ou banco de dados. O login, a consulta FIPE, a leitura de comprovantes e a importação de débitos são simulações. Use somente dados fictícios.

A ilustração do Honda Civic foi gerada com o ChatGPT.

## Equipe de Front-End

- Lucas Felipe
- Daniel Vinícius
- Renata Soares
