import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Itinerary } from "@/types/itinerary";

const PREFIX = "tripmate:itinerary:";

export async function getItinerary(
  tripId: string,
): Promise<Itinerary | null> {
  const data = await AsyncStorage.getItem(PREFIX + tripId);
  return data ? JSON.parse(data) as Itinerary : null;
}

export async function saveItinerary(
  itinerary: Itinerary,
): Promise<void> {
  await AsyncStorage.setItem(
    PREFIX + itinerary.tripId,
    JSON.stringify(itinerary),
  );
}

export async function deleteItinerary(
  tripId: string,
): Promise<void> {
  await AsyncStorage.removeItem(PREFIX + tripId);
}
