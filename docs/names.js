// Two everyday words that make no sense together. Every word has at most 6
// letters, so any pair fits the 12-character limit for names.
export const FIRST = ['Soggy', 'Angry', 'Sneaky', 'Fluffy', 'Crispy', 'Wobbly', 'Grumpy', 'Spicy', 'Sleepy', 'Fancy', 'Bouncy', 'Dizzy', 'Salty', 'Clumsy', 'Shiny', 'Hungry', 'Moldy', 'Jazzy', 'Lumpy', 'Cosmic', 'Turbo', 'Secret', 'Royal', 'Rusty', 'Sticky', 'Bald', 'Frozen', 'Melted', 'Tiny', 'Mega', 'Feral', 'Cranky', 'Greasy', 'Fuzzy', 'Humble', 'Shy', 'Loud', 'Damp', 'Burnt'];
export const SECOND = ['Waffle', 'Potato', 'Pickle', 'Noodle', 'Toast', 'Goose', 'Llama', 'Sock', 'Turnip', 'Pigeon', 'Muffin', 'Teapot', 'Walrus', 'Spoon', 'Cactus', 'Nugget', 'Donut', 'Badger', 'Carrot', 'Banana', 'Toilet', 'Wizard', 'Lizard', 'Burger', 'Pillow', 'Turkey', 'Shrimp', 'Onion', 'Broom', 'Taco', 'Yeti', 'Bagel', 'Mop', 'Bucket', 'Slug', 'Cheese', 'Beard', 'Elbow', 'Ladder', 'Napkin'];

const pick = list => list[crypto.getRandomValues(new Uint32Array(1))[0] % list.length];
export const randomName = () => pick(FIRST) + pick(SECOND);
