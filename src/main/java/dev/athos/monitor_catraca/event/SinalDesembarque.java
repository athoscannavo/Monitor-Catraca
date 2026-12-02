package dev.athos.monitor_catraca.event;

import org.springframework.context.ApplicationEvent;

import java.time.Instant;

/**
 * Sinal bruto emitido pelo simulador de sensores das portas traseiras (desembarque).
 * Apenas transporta dados do evento; não contém lógica de negócio.
 * O núcleo da aplicação escuta esse sinal e processa estado/persistência/telemetria.
 */
public class SinalDesembarque extends ApplicationEvent {

    private final Long onibusId;
    private final String sensor;
    private final Instant timestamp;

    public SinalDesembarque(Object source, Long onibusId, String sensor) {
        super(source);
        this.onibusId = onibusId;
        this.sensor = sensor;
        this.timestamp = Instant.now();
    }

    public Long getOnibusId() {
        return onibusId;
    }

    public String getSensor() {
        return sensor;
    }

    public Instant getOcorridoEm() {
        return timestamp;
    }
}
