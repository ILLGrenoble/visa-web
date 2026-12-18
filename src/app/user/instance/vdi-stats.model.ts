export class VdiStats {
    timeElapsed: number = 0;
    totalDataReceived: number = 0;
    dataReceivedRate: number = 0;

    constructor(config: Partial<VdiStats>) {
        Object.assign(this, config);
    }
}
