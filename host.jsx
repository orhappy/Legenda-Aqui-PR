function contarFaixas() {
  try {
    var seq = app.project.activeSequence;
    return seq ? String(seq.audioTracks.numTracks) : "0";
  } catch (e) { return "0"; }
}

function exportarAudio(saida, preset, faixa) {
  var antes = [], faixas = null;
  try {
    var seq = app.project.activeSequence;
    if (!seq) return "Abra uma sequência.";
    faixas = seq.audioTracks;
    if (faixa >= faixas.numTracks) return "Essa faixa não existe nesta sequência.";
    if (faixa >= 0) {
      // silencia as outras faixas só durante a exportação
      for (var i = 0; i < faixas.numTracks; i++) {
        antes[i] = faixas[i].isMuted();
        faixas[i].setMute(i === faixa ? 0 : 1);
      }
    }
    // exporta só o trecho entre In e Out
    return String(seq.exportAsMediaDirect(saida, preset, app.encoder.ENCODE_IN_TO_OUT));
  } catch (e) {
    return e.toString();
  } finally {
    for (var j = 0; j < antes.length; j++) faixas[j].setMute(antes[j] ? 1 : 0);
  }
}

function criarLegendas(srt) {
  try {
    var seq = app.project.activeSequence;
    var raiz = app.project.rootItem;
    // posição do In em segundos (negativo = sem marcação)
    var inicio = Math.max(0, seq.getInPointAsTime().seconds);
    app.project.importFiles([srt], true, raiz, false);
    var nome = decodeURI(new File(srt).name);
    for (var i = raiz.children.numItems - 1; i >= 0; i--) {
      if (raiz.children[i].name === nome) {
        return seq.createCaptionTrack(raiz.children[i], inicio) ? "OK"
          : "Arraste " + nome + " do painel Projeto para a timeline.";
      }
    }
    return "O arquivo de legendas não foi importado.";
  } catch (e) { return e.toString(); }
}
