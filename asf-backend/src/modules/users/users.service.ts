import User from "../../models/user.model.js";
import type { CreateUserInput } from "./users.interface.js";

// Data accepted when creating a user
// export type 

// Create a new user
 const createUserIntoDB = async (userData: CreateUserInput) => {
  const user = await User.create(userData);

  return user;
};


const usersService = {
    createUserIntoDB,
};

export default usersService;