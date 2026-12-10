export default {
    CategoryCollection: {
        items: async (collection)=>{
            const items = await collection.items();
            return items;
        }
    }
};
