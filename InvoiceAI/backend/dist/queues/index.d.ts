import { Queue, Worker } from 'bullmq';
export declare const invoiceQueue: Queue<any, any, string, any, any, string>;
export declare const notificationQueue: Queue<any, any, string, any, any, string>;
export declare const aiQueue: Queue<any, any, string, any, any, string>;
export declare const reminderQueue: Queue<any, any, string, any, any, string>;
export declare function initQueues(): Promise<void>;
export declare function startInvoiceWorker(): Worker<any, any, string>;
export declare function startNotificationWorker(): Worker<any, any, string>;
export declare function startAIWorker(): Worker<any, any, string>;
export declare function startReminderWorker(): Worker<any, any, string>;
export declare function startAllWorkers(): Worker<any, any, string>[];
//# sourceMappingURL=index.d.ts.map