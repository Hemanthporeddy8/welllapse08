export type FoodSeed = {
  name: string;
  category: string;
  serving: string;
  kcal: number;
  protein: number;
  carb: number;
  fat: number;
  palette: string;
  texture: string;
  tags: string;
};

// Real-world reference values, per the serving listed.
export const FOODS: FoodSeed[] = [
  { name: "Grilled Chicken Breast", category: "protein", serving: "150 g", kcal: 248, protein: 46, carb: 0, fat: 5, palette: "#d8b98a,#c79a63,#efe0c8", texture: "seared", tags: "lean,prep" },
  { name: "Poached Salmon Fillet", category: "protein", serving: "140 g", kcal: 280, protein: 34, carb: 0, fat: 16, palette: "#e8927c,#d97a63,#f4d9c9", texture: "soft", tags: "omega3" },
  { name: "Beef Burger", category: "fast", serving: "1 burger", kcal: 540, protein: 30, carb: 41, fat: 27, palette: "#c98b4b,#8b5a2b,#e8c98f", texture: "fried", tags: "cheese,bun" },
  { name: "Cheeseburger Deluxe", category: "fast", serving: "1 burger", kcal: 660, protein: 35, carb: 44, fat: 38, palette: "#b87a3e,#6f4520,#e0b06a", texture: "fried", tags: "cheese" },
  { name: "Thin Crust Pizza", category: "fast", serving: "2 slices", kcal: 470, protein: 20, carb: 54, fat: 19, palette: "#e0a94f,#c1622f,#f2e2b8", texture: "baked", tags: "cheese,tomato" },
  { name: "French Fries", category: "fast", serving: "120 g", kcal: 365, protein: 4, carb: 48, fat: 17, palette: "#e8bb52,#d29b34,#f6e6b0", texture: "fried", tags: "potato" },
  { name: "Fried Chicken Piece", category: "fast", serving: "2 pieces", kcal: 490, protein: 32, carb: 22, fat: 31, palette: "#b5762f,#8a5220,#e3b877", texture: "fried", tags: "crispy" },
  { name: "Hot Dog", category: "fast", serving: "1 sausage", kcal: 290, protein: 12, carb: 23, fat: 17, palette: "#cf8b56,#a35f30,#f0d7ab", texture: "processed", tags: "bun" },
  { name: "Margherita Flatbread", category: "fast", serving: "1 personal", kcal: 380, protein: 16, carb: 48, fat: 14, palette: "#e6c071,#cf7048,#f7f0da", texture: "baked", tags: "tomato,basil" },
  { name: "Cheese Omelette", category: "breakfast", serving: "3 eggs", kcal: 320, protein: 24, carb: 3, fat: 24, palette: "#f0cf6b,#e3ba4e,#faf0cd", texture: "soft", tags: "egg,cheese" },
  { name: "Scrambled Eggs", category: "breakfast", serving: "2 eggs", kcal: 182, protein: 12, carb: 2, fat: 13, palette: "#f2d878,#e8c45c,#fbf3d4", texture: "soft", tags: "egg" },
  { name: "Bacon Strips", category: "breakfast", serving: "3 rashers", kcal: 160, protein: 11, carb: 1, fat: 12, palette: "#a8503a,#7d3325,#d99177", texture: "fried", tags: "pork,salty" },
  { name: "Buttermilk Pancakes", category: "breakfast", serving: "3 pancakes", kcal: 350, protein: 8, carb: 58, fat: 9, palette: "#e0b06a,#c9903f,#f7e9c8", texture: "baked", tags: "sweet,syrup" },
  { name: "Granola & Yoghurt", category: "breakfast", serving: "350 g bowl", kcal: 310, protein: 14, carb: 44, fat: 9, palette: "#e6d4a8,#c9a86a,#fbf6ea", texture: "grainy", tags: "dairy,sweet" },
  { name: "Avocado Toast", category: "breakfast", serving: "1 slice", kcal: 290, protein: 8, carb: 26, fat: 18, palette: "#8fae5c,#6f8f43,#e8d9a8", texture: "leafy", tags: "bread,veg" },
  { name: "Bagel with Cream Cheese", category: "breakfast", serving: "1 bagel", kcal: 360, protein: 12, carb: 50, fat: 12, palette: "#d9ab63,#c08c46,#f7ecd8", texture: "baked", tags: "bread,dairy" },
  { name: "Beef Tacos", category: "mexican", serving: "3 tacos", kcal: 520, protein: 27, carb: 42, fat: 26, palette: "#d9a25a,#8f5a2c,#7fa04f", texture: "fried", tags: "beef,tortilla" },
  { name: "Chicken Burrito", category: "mexican", serving: "1 large", kcal: 610, protein: 38, carb: 66, fat: 20, palette: "#c9a267,#9a6b38,#e9dcc0", texture: "grainy", tags: "rice,tortilla" },
  { name: "Cheese Quesadilla", category: "mexican", serving: "2 wedges", kcal: 430, protein: 21, carb: 36, fat: 23, palette: "#e2bd77,#c99a4c,#f8eed6", texture: "baked", tags: "cheese,tortilla" },
  { name: "Sushi Salmon Roll", category: "japanese", serving: "6 pieces", kcal: 300, protein: 16, carb: 44, fat: 6, palette: "#e79a80,#f2e7d6,#6f8f43", texture: "soft", tags: "rice,fish" },
  { name: "Chicken Katsu Curry", category: "japanese", serving: "1 plate", kcal: 720, protein: 36, carb: 78, fat: 28, palette: "#d6a253,#a8762f,#efe0c0", texture: "fried", tags: "rice,curry" },
  { name: "Ramen Bowl", category: "japanese", serving: "500 ml", kcal: 550, protein: 27, carb: 66, fat: 20, palette: "#d9a96b,#b67f3f,#f3e7cd", texture: "soft", tags: "noodle,broth" },
  { name: "Margherita Pasta", category: "italian", serving: "320 g", kcal: 520, protein: 20, carb: 74, fat: 16, palette: "#e2a05c,#c4663a,#f6ecd2", texture: "soft", tags: "tomato,pasta" },
  { name: "Carbonara", category: "italian", serving: "300 g", kcal: 640, protein: 26, carb: 68, fat: 30, palette: "#eed28c,#d8b45f,#fbf3dd", texture: "soft", tags: "pasta,egg" },
  { name: "Lasagne Bolognese", category: "italian", serving: "1 portion", kcal: 590, protein: 32, carb: 52, fat: 27, palette: "#cf8350,#9c5330,#efdfbc", texture: "baked", tags: "beef,cheese" },
  { name: "Garlic Bread", category: "italian", serving: "2 pieces", kcal: 250, protein: 6, carb: 30, fat: 12, palette: "#e0b871,#c49345,#f9efd6", texture: "baked", tags: "bread,butter" },
  { name: "Caesar Salad", category: "salad", serving: "250 g", kcal: 280, protein: 14, carb: 12, fat: 21, palette: "#8fae5c,#6d8c41,#f2ecd6", texture: "leafy", tags: "greens,dressing" },
  { name: "Greek Salad", category: "salad", serving: "300 g", kcal: 240, protein: 8, carb: 14, fat: 18, palette: "#6f9448,#4f7033,#e9e2cc", texture: "leafy", tags: "feta,veg" },
  { name: "Garden Salad Bowl", category: "salad", serving: "200 g", kcal: 120, protein: 4, carb: 11, fat: 7, palette: "#7fa356,#5f8040,#e7ecd8", texture: "leafy", tags: "veg,raw" },
  { name: "Grain Bowl with Chicken", category: "bowl", serving: "450 g", kcal: 480, protein: 34, carb: 52, fat: 14, palette: "#d6b877,#a8873f,#8fae5c", texture: "grainy", tags: "rice,mealprep" },
  { name: "Poke Bowl", category: "bowl", serving: "400 g", kcal: 430, protein: 28, carb: 50, fat: 12, palette: "#e79a80,#8fae5c,#f0e4cd", texture: "soft", tags: "rice,fish" },
  { name: "Fried Rice with Egg", category: "rice", serving: "350 g", kcal: 520, protein: 17, carb: 72, fat: 18, palette: "#e3c37f,#cd9f4c,#f7eed4", texture: "grainy", tags: "rice,egg" },
  { name: "Steak with Potatoes", category: "protein", serving: "250 g plate", kcal: 620, protein: 45, carb: 34, fat: 32, palette: "#9a5b3a,#7a4028,#e2cf9c", texture: "seared", tags: "beef,potato" },
  { name: "Peanut Butter Toast", category: "snack", serving: "1 slice", kcal: 300, protein: 11, carb: 28, fat: 17, palette: "#c79a63,#a87c46,#f1e2c4", texture: "grainy", tags: "nut,bread" },
  { name: "Mixed Nuts", category: "snack", serving: "40 g", kcal: 230, protein: 8, carb: 8, fat: 20, palette: "#b58a52,#8f6837,#e4cfa6", texture: "grainy", tags: "nut,fat" },
  { name: "Dark Chocolate Bar", category: "snack", serving: "40 g", kcal: 215, protein: 3, carb: 24, fat: 13, palette: "#5f3a24,#452717,#8a5b3b", texture: "smooth", tags: "sweet" },
  { name: "Potato Chips", category: "snack", serving: "50 g bag", kcal: 270, protein: 4, carb: 27, fat: 17, palette: "#e8c877,#d0a94c,#f8edc9", texture: "fried", tags: "crispy,salty" },
  { name: "Ice Cream Sundae", category: "dessert", serving: "1 cup", kcal: 330, protein: 6, carb: 41, fat: 16, palette: "#f3e3cf,#e6c9a8,#c98b6a", texture: "smooth", tags: "sweet,dairy" },
  { name: "Chocolate Brownie", category: "dessert", serving: "1 piece", kcal: 260, protein: 4, carb: 34, fat: 13, palette: "#5b3620,#402415,#7d5233", texture: "baked", tags: "sweet" },
  { name: "Apple", category: "fruit", serving: "1 medium", kcal: 95, protein: 0, carb: 25, fat: 0, palette: "#c94f3f,#9c3427,#e6d98f", texture: "smooth", tags: "raw,fiber" },
  { name: "Banana", category: "fruit", serving: "1 medium", kcal: 105, protein: 1, carb: 27, fat: 0, palette: "#eed866,#d4bc42,#f8f0c4", texture: "smooth", tags: "raw,potassium" },
  { name: "Orange", category: "fruit", serving: "1 medium", kcal: 62, protein: 1, carb: 15, fat: 0, palette: "#ee9b3c,#d47e22,#f8dfae", texture: "smooth", tags: "raw,vitc" },
  { name: "Blueberries", category: "fruit", serving: "150 g", kcal: 86, protein: 1, carb: 21, fat: 0, palette: "#4a4a7a,#33335c,#8f8fb8", texture: "smooth", tags: "raw,antioxidant" },
  { name: "Watermelon Slice", category: "fruit", serving: "280 g", kcal: 84, protein: 2, carb: 21, fat: 0, palette: "#d9524f,#b23b3b,#8fbf6a", texture: "soft", tags: "raw,hydrating" },
  { name: "Protein Shake", category: "drink", serving: "400 ml", kcal: 160, protein: 30, carb: 6, fat: 2, palette: "#efe4d2,#ddd0b8,#f8f4ea", texture: "smooth", tags: "whey,lean" },
  { name: "Latte", category: "drink", serving: "350 ml", kcal: 130, protein: 7, carb: 13, fat: 6, palette: "#d9c3a3,#b3906a,#f5ece0", texture: "smooth", tags: "coffee,dairy" },
  { name: "Fresh Orange Juice", category: "drink", serving: "300 ml", kcal: 132, protein: 2, carb: 31, fat: 0, palette: "#f0a33f,#d98a24,#f9dfae", texture: "smooth", tags: "juice,sweet" },
  { name: "Cola", category: "drink", serving: "330 ml can", kcal: 139, protein: 0, carb: 35, fat: 0, palette: "#5a2f1c,#3d1e11,#8f5a3b", texture: "smooth", tags: "soda,sweet" },
  { name: "Lentil Soup", category: "soup", serving: "400 ml", kcal: 230, protein: 14, carb: 36, fat: 4, palette: "#c79a5c,#a3773c,#eadfc2", texture: "soft", tags: "veg,fiber" },
  { name: "Chicken Noodle Soup", category: "soup", serving: "400 ml", kcal: 190, protein: 15, carb: 22, fat: 4, palette: "#dfc58f,#c1a361,#f4ecd6", texture: "soft", tags: "broth" },
];
