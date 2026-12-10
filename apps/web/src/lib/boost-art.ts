import {
  SKU_AUTOCLICK_2H,
  SKU_ENERGY_CAP_X2_2H,
  SKU_ENERGY_REGEN_X3_2H,
  SKU_MULT_X2_1H,
  SKU_OFFLINE_FULL_8H,
  SKU_OFFLINE_ENERGY_8H,
} from "@tapforge/shared";
import artAutoclick from "../assets/boost/autoclick.jpg";
import artMult from "../assets/boost/mult-x2.jpg";
import artOffline from "../assets/boost/offline.jpg";

const BOOST_ART: Record<string, string> = {
  [SKU_AUTOCLICK_2H]: artAutoclick,
  [SKU_MULT_X2_1H]: artMult,
  [SKU_OFFLINE_FULL_8H]: artOffline,
  [SKU_OFFLINE_ENERGY_8H]: artOffline,
  [SKU_ENERGY_REGEN_X3_2H]: artAutoclick,
  [SKU_ENERGY_CAP_X2_2H]: artMult,
};

export function boostArtSrc(sku: string): string | undefined {
  return BOOST_ART[sku];
}