import { getSetting } from '@evershop/evershop/setting/services';
/**
 * Id used until a merchant saves the field in Settings > Store Setting, so
 * the pixel keeps firing after this change ships. Saving an empty value
 * stores '' and turns the pixel off.
 */ const DEFAULT_META_PIXEL_ID = '1163186203372956';
export default {
    Setting: {
        metaPixelId: async ()=>{
            const value = await getSetting('metaPixelId', DEFAULT_META_PIXEL_ID);
            return typeof value === 'string' ? value.trim() : '';
        }
    }
};
