# BLUDV para Stremio

Manifesto local: http://localhost:7000/manifest.json

**Estado da hospedagem:** os catálogos funcionam na Vercel, mas a origem retorna
HTTP 403 com a página Cloudflare "Just a moment..." ao consultar as páginas de
download a partir da hospedagem. Os streams foram validados no ambiente local;
o endereço Vercel ainda não oferece reprodução funcional. Mudar os cabeçalhos,
o runtime e o perfil TLS não resolveu esse bloqueio nos testes de produção.

## Executar

Na Vercel usa Node.js 24. Localmente também foi testado com Node.js 26.
Execute `npm ci` e `npm start`, ou abra `Iniciar-BLUDV.cmd` no Windows.
O manifesto local fica em `http://localhost:7000/manifest.json`.
O processo precisa permanecer em execução enquanto o addon é usado.

`BLUDV_BASE_URL` configura a origem, atualmente `https://bludv2.com`.
Na Vercel, atualize essa variável em Production antes de publicar uma mudança de domínio.

## Compatibilidade com o site atual

A API WordPress fornece o catálogo e os metadados. Os links de download são
extraídos do HTML público da postagem, pois não aparecem mais em `content.rendered`.
O resolver acompanha os redirecionamentos de `/gate/go/`, mantém cookies isolados
por consulta e lê o magnet na resposta final, sem executar JavaScript externo.

O callback da origem rejeita consultas rápidas demais. O resolver aguarda até
12 segundos desde o início da resolução; uma consulta sem cache levou cerca de
15 segundos nos testes locais. Magnets resolvidos ficam em cache por 30 minutos
na instância da função. Falhas não ficam em cache. Mudanças no fluxo ou nos
domínios intermediários podem exigir atualização do resolver.

Nas séries, o addon seleciona a temporada da postagem e a linha do episódio
solicitado pelo Stremio. Pacotes sem identificação individual de episódio não
são retornados, pois exigiriam identificar o arquivo correto dentro do torrent.

## Verificação

`npm test` verifica o parser, o filtro de episódios, a restrição de destinos,
os cookies por domínio, os redirecionamentos e o comportamento do cache com
um fluxo HTTP simulado a partir do observado no site. Não depende da rede.

Os testes de integração reais verificam catálogos e respostas `stream` com
hashes e trackers. Isso não comprova disponibilidade de peers nem reprodução.
