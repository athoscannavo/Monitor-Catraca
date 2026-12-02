package dev.athos.monitor_catraca.event;

import dev.athos.monitor_catraca.service.TransporteService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Listener do sinal de embarque.
 * Recebe sinais brutos dos simuladores e delega o processamento de negócio ao TransporteService.
 * Não conhece detalhes de hardware; apenas processa o sinal recebido.
 */
@Component
public class SinalEmbarqueListener {

    private static final Logger log = LoggerFactory.getLogger(SinalEmbarqueListener.class);
    private final TransporteService transporteService;

    public SinalEmbarqueListener(TransporteService transporteService) {
        this.transporteService = transporteService;
    }

    @EventListener
    @Transactional
    public void onSinalEmbarque(SinalEmbarque event) {
        log.debug("[SINAL EMBARQUE] ônibusId={} sensor={} ocorridoEm={}",
                event.getOnibusId(), event.getSensor(), event.getOcorridoEm());

        // Um sinal = um passageiro (registro granular)
        try {
            transporteService.registrarEmbarque(event.getOnibusId(), 1);
        } catch (Exception e) {
            log.warn("[SINAL EMBARQUE] falha ao processar ônibusId={}: {}",
                    event.getOnibusId(), e.getMessage());
        }
    }
}
