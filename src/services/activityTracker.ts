import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { db } from '../firebase';

const COLLECTION = 'studentActivity';

export async function trackActivity(
  erpNumber: string,
  experimentId: string,
  action: string,
  details: Record<string, unknown>,
): Promise<void> {
  try {
    await addDoc(collection(db, COLLECTION), {
      erpNumber,
      experimentId,
      action,
      details,
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('[activityTracker] trackActivity error:', err);
  }
}

export async function trackExperimentSwitch(
  erpNumber: string,
  newExperimentId: string,
): Promise<void> {
  try {
    await addDoc(collection(db, COLLECTION), {
      erpNumber,
      experimentId: newExperimentId,
      action: 'experiment_switch',
      details: { newExperimentId },
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('[activityTracker] trackExperimentSwitch error:', err);
  }
}

export async function trackReset(
  erpNumber: string,
  experimentId: string,
): Promise<void> {
  try {
    await addDoc(collection(db, COLLECTION), {
      erpNumber,
      experimentId,
      action: 'reset',
      details: {},
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('[activityTracker] trackReset error:', err);
  }
}

export async function trackObservation(
  erpNumber: string,
  experimentId: string,
  observationData: Record<string, unknown>,
): Promise<void> {
  try {
    await addDoc(collection(db, COLLECTION), {
      erpNumber,
      experimentId,
      action: 'recorded_observation',
      details: observationData,
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('[activityTracker] trackObservation error:', err);
  }
}

export async function trackAutoPopulate(
  erpNumber: string,
  experimentId: string,
): Promise<void> {
  try {
    await addDoc(collection(db, COLLECTION), {
      erpNumber,
      experimentId,
      action: 'auto_populate',
      details: {},
      timestamp: serverTimestamp(),
    });
  } catch (err) {
    console.error('[activityTracker] trackAutoPopulate error:', err);
  }
}
