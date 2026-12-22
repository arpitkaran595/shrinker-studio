// Batch Progress Tracker & Metrics Aggregator
import { QueueItem } from '../types';

export interface BatchMetrics {
  totalTasks: number;
  completedTasks: number;
  processingTasks: number;
  queuedTasks: number;
  failedTasks: number;
  
  totalOriginalSizeBytes: number;
  totalOutputSizeBytes: number;
  totalBytesSaved: number;
  overallCompressionRatio: number; // % space saved
  
  overallPercentage: number;
  averageEncodingSpeed: number; // e.g. 2.4x
  estimatedRemainingSeconds: number;
}

export function calculateBatchMetrics(items: QueueItem[]): BatchMetrics {
  const totalTasks = items.length;
  if (totalTasks === 0) {
    return {
      totalTasks: 0,
      completedTasks: 0,
      processingTasks: 0,
      queuedTasks: 0,
      failedTasks: 0,
      totalOriginalSizeBytes: 0,
      totalOutputSizeBytes: 0,
      totalBytesSaved: 0,
      overallCompressionRatio: 0,
      overallPercentage: 0,
      averageEncodingSpeed: 0,
      estimatedRemainingSeconds: 0,
    };
  }

  let completedTasks = 0;
  let processingTasks = 0;
  let queuedTasks = 0;
  let failedTasks = 0;

  let totalOriginalSizeBytes = 0;
  let totalOutputSizeBytes = 0;
  let percentageSum = 0;
  let activeSpeedSum = 0;
  let remainingSecondsSum = 0;

  for (const item of items) {
    totalOriginalSizeBytes += item.file.size;

    switch (item.status) {
      case 'completed':
        completedTasks++;
        totalOutputSizeBytes += item.outputFilesize || item.file.size;
        percentageSum += 100;
        break;
      case 'processing':
        processingTasks++;
        percentageSum += item.progress.percentage;
        activeSpeedSum += item.progress.encodingSpeed;
        remainingSecondsSum += item.progress.etaSeconds;
        break;
      case 'queued':
      case 'analyzing':
        queuedTasks++;
        break;
      case 'error':
        failedTasks++;
        totalOutputSizeBytes += item.file.size; // No savings on failure
        percentageSum += 100;
        break;
      case 'paused':
      case 'cancelled':
        break;
    }
  }

  const totalBytesSaved = Math.max(0, totalOriginalSizeBytes - totalOutputSizeBytes);
  const overallCompressionRatio = totalOriginalSizeBytes > 0
    ? Math.round((totalBytesSaved / totalOriginalSizeBytes) * 100)
    : 0;

  const overallPercentage = Math.round(percentageSum / totalTasks);
  const averageEncodingSpeed = processingTasks > 0 ? parseFloat((activeSpeedSum / processingTasks).toFixed(1)) : 1.0;

  return {
    totalTasks,
    completedTasks,
    processingTasks,
    queuedTasks,
    failedTasks,
    totalOriginalSizeBytes,
    totalOutputSizeBytes,
    totalBytesSaved,
    overallCompressionRatio,
    overallPercentage,
    averageEncodingSpeed,
    estimatedRemainingSeconds: Math.round(remainingSecondsSum),
  };
}
