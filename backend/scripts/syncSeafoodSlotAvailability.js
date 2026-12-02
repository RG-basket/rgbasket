require('dotenv').config({ path: require('path').resolve(__dirname, '../.env') });
const mongoose = require('mongoose');
const SlotConfig = require('../models/SlotConfig');
const Product = require('../models/Product');
const ProductSlotAvailability = require('../models/ProductSlotAvailability');

const WHOLE_FISH_KEYWORDS = [
    'hilsa', 'ilisi', 'pomfret', 'rupchandi', 'vetki', 'bhetki', 'barramundi',
    'snapper', 'chital', 'crab', 'macha'
];

async function run() {
    try {
        console.log('🔄 Connecting to MongoDB...');
        await mongoose.connect(process.env.MONGODB_URI);
        console.log('✅ Connected to MongoDB');

        // 1. Fetch all slots
        const allSlots = await SlotConfig.find().sort({ startTime: 1 });
        const allSlotNames = allSlots.map(s => s.name);
        console.log('\n📋 Current Active Slots:', allSlotNames);

        const morningSlot1 = allSlotNames.find(n => n.includes('Morning - First Half')) || allSlotNames[0];
        const morningSlot2 = allSlotNames.find(n => n.includes('Morning - Second Half')) || allSlotNames[1];

        console.log(`🌅 1st Morning Slot: "${morningSlot1}"`);
        console.log(`🌅 2nd Morning Slot: "${morningSlot2}"`);

        // Slots to block on Sunday, Wednesday, Friday (all except morningSlot1 and morningSlot2)
        const allowedSlotsOnCatchDays = [morningSlot1, morningSlot2];
        const blockedSlotsOnCatchDays = allSlotNames.filter(n => !allowedSlotsOnCatchDays.includes(n));

        // Slots to block on non-catch days (Mon, Tue, Thu, Sat)
        const blockedSlotsOnClosedDays = [...allSlotNames];

        console.log(`⛔ Blocked on Sun, Wed, Fri (other slots):`, blockedSlotsOnCatchDays);
        console.log(`⛔ Blocked on Mon, Tue, Thu, Sat (all slots):`, blockedSlotsOnClosedDays);

        // 2. Fetch all seafood special request products
        const seafoodProducts = await Product.find({
            isSpecialRequest: true,
            $or: [
                { category: { $regex: /fish|seafood/i } },
                { categories: { $in: [/fish/i, /seafood/i] } },
                { name: { $regex: /fish|prawn|crab|pomfret|rohu|catla|ilish|hilsa|vetki|snapper|chital|tuna/i } }
            ]
        });

        console.log(`\n🐟 Found ${seafoodProducts.length} Seafood Special Request Products to configure.`);

        let totalRecordsUpdated = 0;

        for (const prod of seafoodProducts) {
            console.log(`\n⚙️ Processing: "${prod.name}" (ID: ${prod._id})`);

            // Check if this should be flagged as whole fish only
            const lowerName = (prod.name || '').toLowerCase();
            const shouldBeWholeFish = WHOLE_FISH_KEYWORDS.some(kw => lowerName.includes(kw));
            
            prod.availableSlots = allowedSlotsOnCatchDays;
            if (shouldBeWholeFish) {
                prod.isWholeFishOnly = true;
                console.log(`   🏷️ Flagged as Whole Fish Only`);
            }
            await prod.save();

            // Configure each of the 7 days of the week in ProductSlotAvailability
            const daysOfWeek = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

            for (const day of daysOfWeek) {
                const isCatchDay = (day === 'Sunday' || day === 'Wednesday' || day === 'Friday');
                const unavailableSlots = isCatchDay ? blockedSlotsOnCatchDays : blockedSlotsOnClosedDays;
                const reason = isCatchDay
                    ? 'Only Morning 1st & 2nd slots available for fresh morning catch'
                    : 'Fresh seafood special requests are only procured & delivered on Sunday, Wednesday, and Friday';

                await ProductSlotAvailability.findOneAndUpdate(
                    { productId: prod._id, dayOfWeek: day },
                    {
                        productId: prod._id,
                        dayOfWeek: day,
                        unavailableSlots,
                        reason,
                        isActive: true
                    },
                    { upsert: true, new: true }
                );
                totalRecordsUpdated++;
            }
            console.log(`   ✅ 7-day slot availability matrix configured (Sun, Wed, Fri morning only)`);
        }

        console.log(`\n🎉 Success! Configured ${seafoodProducts.length} products with ${totalRecordsUpdated} slot availability records.`);
        await mongoose.disconnect();
        console.log('🔌 Disconnected from MongoDB');
    } catch (err) {
        console.error('❌ Error executing script:', err);
        process.exit(1);
    }
}

run();
