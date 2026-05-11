# Monty Hall Enum
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor, as_completed
from random import choice, randint
from timeit import timeit
from typing import Callable

from tqdm import tqdm


def game(upper_limit):
    doors_info = [False for i in range(upper_limit)]
    idxes = [i for i in range(upper_limit)]
    which_door_is_car = randint(1, upper_limit) - 1
    doors_info[which_door_is_car] = True

    # Step 1: Pick a door
    init_pick = randint(1, upper_limit) - 1

    # Step 2: Pick a sheep door
    if init_pick == which_door_is_car:
        # idxes.remove(init_pick)
        # host_choice = choice(idxes)
        # idxes.remove(host_choice)

        # return doors_info[choice(idxes)]
        return False

    else:
        idxes.remove(which_door_is_car)
        idxes.remove(init_pick)
        host_choice = choice(idxes)
        idxes.remove(host_choice)

        idxes.append(which_door_is_car)
        return doors_info[choice(idxes)]



# def run_game(upper_limit,total_iterations):


# def run_game(game: Callable, N):
#     total = 0
#     success = 0
#     required_total = 100000000

#     with ThreadPoolExecutor(max_workers=16) as executor:
#         for result in tqdm(executor.map(game, [N for i in range(required_total)]), total=required_total):
#             success+=result
#     return total, success


# def run_game(game: Callable, N, required_total):
#     success = 0
#     with ThreadPoolExecutor(max_workers=16) as executor:
#         future_to_result = {executor.submit(game, N): i for i in range(required_total)}
#         for future in tqdm(as_completed(future_to_result), total=required_total):
#             success += future.result()
#     return success


def run_game(game: Callable, N, required_total):
    x=0
    for _ in range(required_total):
        x+=game(N)
    return x


if __name__ == '__main__':
    try:
        total = 100000000
        for N in range(3, 50):
            # execution_time = timeit(lambda: game(N), number=10000000)
            # print(execution_time)
            success = run_game(game, N, total)
            print(f"N = {N}, Win / Total: {success} / {total} = {success /total*100:.2f}%, EX-1/N = {(success/total-1/N)*100:.2f}%")
    except KeyboardInterrupt:
        exit()
